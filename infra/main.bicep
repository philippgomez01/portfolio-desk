// Portfolio Desk on Azure.
//
//   Container Apps (app + migration init container)
//     -> user-assigned managed identity -> Key Vault (secrets)
//     -> PostgreSQL Flexible Server (TLS only)
//   Sign-in: Microsoft Entra ID through Container Apps built-in authentication
//   Logs:    Log Analytics
//
// Everything is created in one region. The default is Switzerland North, so
// that client data stays in Switzerland.

targetScope = 'resourceGroup'

@description('Azure region for all resources.')
param location string = 'switzerlandnorth'

@description('Short prefix for resource names (lowercase letters and digits).')
@minLength(3)
@maxLength(12)
param namePrefix string = 'pfdesk'

@description('Container image to run, including tag.')
param containerImage string

@description('Entra ID tenant that users sign in with.')
param entraTenantId string

@description('Client ID of the Entra ID app registration for this application.')
param entraClientId string

@description('PostgreSQL administrator password. Stored in Key Vault, never in app settings.')
@secure()
param postgresAdminPassword string

@description('Optional Anthropic API key. Leave empty to run without any external AI call.')
@secure()
param anthropicApiKey string = ''

var suffix = uniqueString(resourceGroup().id)
var postgresAdmin = 'pfdeskadmin'
var databaseName = 'portfolio_desk'
var hasAiKey = !empty(anthropicApiKey)

// Built-in role: Key Vault Secrets User (read secret values, nothing else).
var keyVaultSecretsUserRoleId = '4633458b-17de-408a-b874-0445c86b69e6'

// --- observability ------------------------------------------------------------

resource logs 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: '${namePrefix}-logs-${suffix}'
  location: location
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30
  }
}

// --- identity and secrets -----------------------------------------------------

resource identity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: '${namePrefix}-id-${suffix}'
  location: location
}

resource vault 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: '${namePrefix}kv${suffix}'
  location: location
  properties: {
    tenantId: subscription().tenantId
    sku: { family: 'A', name: 'standard' }
    enableRbacAuthorization: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 30
    enablePurgeProtection: true
  }
}

// The application identity can read secrets and do nothing else in the vault.
resource vaultRead 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: vault
  name: guid(vault.id, identity.id, keyVaultSecretsUserRoleId)
  properties: {
    principalId: identity.properties.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', keyVaultSecretsUserRoleId)
  }
}

resource databaseUrlSecret 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = {
  parent: vault
  name: 'database-url'
  properties: {
    value: 'postgresql://${postgresAdmin}:${uriComponent(postgresAdminPassword)}@${postgres.properties.fullyQualifiedDomainName}:5432/${databaseName}?sslmode=require'
  }
}

resource anthropicSecret 'Microsoft.KeyVault/vaults/secrets@2023-07-01' = if (hasAiKey) {
  parent: vault
  name: 'anthropic-api-key'
  properties: {
    value: anthropicApiKey
  }
}

// --- database -----------------------------------------------------------------

resource postgres 'Microsoft.DBforPostgreSQL/flexibleServers@2024-08-01' = {
  name: '${namePrefix}-pg-${suffix}'
  location: location
  sku: {
    name: 'Standard_B1ms'
    tier: 'Burstable'
  }
  properties: {
    version: '17'
    administratorLogin: postgresAdmin
    administratorLoginPassword: postgresAdminPassword
    storage: { storageSizeGB: 32 }
    backup: {
      backupRetentionDays: 14
      geoRedundantBackup: 'Disabled' // keeps backups in the same region
    }
    highAvailability: { mode: 'Disabled' }
  }

  resource database 'databases' = {
    name: databaseName
    properties: {
      charset: 'UTF8'
      collation: 'en_US.utf8'
    }
  }

  // Reachable from Azure services only, TLS enforced by the server. A private
  // endpoint inside a virtual network is the next hardening step; see
  // docs/AZURE.md.
  resource allowAzure 'firewallRules' = {
    name: 'AllowAzureServices'
    properties: {
      startIpAddress: '0.0.0.0'
      endIpAddress: '0.0.0.0'
    }
  }
}

// --- application --------------------------------------------------------------

resource environment 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: '${namePrefix}-env-${suffix}'
  location: location
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logs.properties.customerId
        sharedKey: logs.listKeys().primarySharedKey
      }
    }
  }
}

var baseSecrets = [
  {
    name: 'database-url'
    keyVaultUrl: databaseUrlSecret.properties.secretUri
    identity: identity.id
  }
]
var aiSecrets = hasAiKey
  ? [
      {
        name: 'anthropic-api-key'
        keyVaultUrl: anthropicSecret.properties.secretUri
        identity: identity.id
      }
    ]
  : []

var baseEnv = [
  { name: 'DATABASE_URL', secretRef: 'database-url' }
  { name: 'AUTH_MODE', value: 'entra' }
  { name: 'NODE_ENV', value: 'production' }
]
var aiEnv = hasAiKey ? [{ name: 'ANTHROPIC_API_KEY', secretRef: 'anthropic-api-key' }] : []

resource app 'Microsoft.App/containerApps@2024-03-01' = {
  name: '${namePrefix}-app'
  location: location
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: {
      '${identity.id}': {}
    }
  }
  properties: {
    managedEnvironmentId: environment.id
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: 3000
        transport: 'auto'
        allowInsecure: false
      }
      secrets: concat(baseSecrets, aiSecrets)
    }
    template: {
      // Migrations run to completion before the new revision takes traffic.
      initContainers: [
        {
          name: 'migrate'
          image: containerImage
          command: ['node_modules/.bin/prisma', 'migrate', 'deploy']
          env: [{ name: 'DATABASE_URL', secretRef: 'database-url' }]
          resources: { cpu: json('0.25'), memory: '0.5Gi' }
        }
      ]
      containers: [
        {
          name: 'app'
          image: containerImage
          env: concat(baseEnv, aiEnv)
          resources: { cpu: json('0.5'), memory: '1Gi' }
          probes: [
            {
              type: 'Liveness'
              httpGet: { path: '/api/health', port: 3000 }
              periodSeconds: 30
            }
            {
              type: 'Readiness'
              httpGet: { path: '/api/health', port: 3000 }
              periodSeconds: 10
            }
          ]
        }
      ]
      // One replica: the login rate limiter is in memory (docs/SECURITY.md).
      scale: { minReplicas: 1, maxReplicas: 1 }
    }
  }
  dependsOn: [vaultRead]
}

// Entra ID sign-in is enforced by the platform, in front of the container.
// Unauthenticated requests never reach the application; the platform passes
// the verified identity in the x-ms-client-principal header and strips any
// copy of it sent by a client.
resource auth 'Microsoft.App/containerApps/authConfigs@2024-03-01' = {
  parent: app
  name: 'current'
  properties: {
    platform: { enabled: true }
    globalValidation: {
      unauthenticatedClientAction: 'RedirectToLoginPage'
      redirectToProvider: 'azureactivedirectory'
      excludedPaths: ['/api/health']
    }
    identityProviders: {
      azureActiveDirectory: {
        enabled: true
        registration: {
          clientId: entraClientId
          openIdIssuer: '${environment().authentication.loginEndpoint}${entraTenantId}/v2.0'
        }
        validation: {
          allowedAudiences: ['api://${entraClientId}', entraClientId]
        }
      }
    }
  }
}

output appUrl string = 'https://${app.properties.configuration.ingress.fqdn}'
output keyVaultName string = vault.name
output postgresHost string = postgres.properties.fullyQualifiedDomainName
