# Deploying to Azure

Everything Azure needs is in [`infra/main.bicep`](../infra/main.bicep). The deployment workflow builds the container image, pushes it to GitHub Container Registry and applies the template.

## What gets created

| Resource | Purpose |
|---|---|
| Container Apps environment and app | Runs the application. An init container applies database migrations before each new revision takes traffic. |
| Built-in authentication (Entra ID) | Sign-in is enforced by the platform, in front of the container. |
| PostgreSQL Flexible Server | Database, TLS only, 14 days of backups kept in-region. |
| Key Vault | Holds the database connection string and the optional AI key. |
| User-assigned managed identity | Lets the app read those secrets. No secret is stored in app settings. |
| Log Analytics workspace | Container and platform logs, 30 days. |

All resources are created in the resource group's deployment region, `switzerlandnorth` by default.

## One-time setup

1. **Resource group** in Switzerland North:

   ```bash
   az group create --name rg-portfolio-desk --location switzerlandnorth
   ```

2. **Entra ID app registration for sign-in.** Create an app registration, add the redirect URI `https://<app-url>/.auth/login/aad/callback` once the app URL is known, and note its client ID.

3. **Entra ID app registration for deployment (OIDC).** Create a second app registration with a federated credential for this repository's `production` environment, and give it the Contributor and Role Based Access Control Administrator roles on the resource group. The second role is needed because the template assigns the Key Vault role to the managed identity.

4. **GitHub environment `production`** with these values:

   | Kind | Name | Value |
   |---|---|---|
   | Variable | `AZURE_CLIENT_ID` | Client ID of the deployment app registration |
   | Variable | `AZURE_TENANT_ID` | Tenant ID |
   | Variable | `AZURE_SUBSCRIPTION_ID` | Subscription ID |
   | Variable | `AZURE_RESOURCE_GROUP` | `rg-portfolio-desk` |
   | Variable | `ENTRA_APP_CLIENT_ID` | Client ID of the sign-in app registration |
   | Secret | `POSTGRES_ADMIN_PASSWORD` | A generated password |
   | Secret | `ANTHROPIC_API_KEY` | Optional. Leave unset to run without AI. |

   Add required reviewers to the environment so that a deployment needs approval.

5. **Make the container image pullable.** The template pulls the image anonymously, which works for a public package. For a private package, add registry credentials to the container app.

## Deploy

Run the **Deploy to Azure** workflow from the Actions tab. To deploy from a workstation instead:

```bash
az deployment group create \
  --resource-group rg-portfolio-desk \
  --template-file infra/main.bicep \
  --parameters containerImage=ghcr.io/<owner>/portfolio-desk:<tag> \
               entraTenantId=<tenant-id> \
               entraClientId=<sign-in-client-id> \
               postgresAdminPassword=<password>
```

The deployment prints the application URL.

## First users

In Entra mode nobody can sign in until they exist in `app_user`: the identity provider proves who someone is, the application decides what they may see. Add the first administrator directly in the database, matching their Entra sign-in name:

```sql
INSERT INTO app_user (id, email, name, role)
VALUES ('usr_admin_1', 'first.last@yourtenant.example', 'First Last', 'ADMIN');
```

Do not run `pnpm db:seed` against this database. It is demo data and refuses to run with `NODE_ENV=production`.

## Cost

The template uses the smallest sizes: a burstable `B1ms` database and half a vCPU for the app. Delete the resource group when you are done with a demonstration:

```bash
az group delete --name rg-portfolio-desk
```

Key Vault has purge protection enabled, so its name stays reserved for the retention period after deletion.

## Hardening before real data

The template favours being readable and cheap to run. Before it holds real client data, close the gaps listed in [`SECURITY.md`](SECURITY.md), starting with a private endpoint for the database and Entra authentication for the database connection.
