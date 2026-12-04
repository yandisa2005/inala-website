# Inala Business Services website (React + Node.js)

Carpet cleaning website for Calgary: marketing pages, customer accounts, and quote requests
based on square footage and carpet type.

**Stack:** React 18 (Vite) front end, Node.js 22 + Express API, Firestore database, Cloud Run hosting.
Passwords are hashed with bcrypt and sessions use an httpOnly cookie (signed JWT).
Quote prices are always recalculated on the server from `server/pricing.js`.

## Layout
- `client/`: React app (`src/App.jsx`, `src/components/`, `src/styles.css`)
- `server/`: Express API (`server.js`) and PLACEHOLDER pricing (`pricing.js`)
- `Dockerfile`: builds the React app, then packages it with the server for Cloud Run

## Change prices, text, and photos
- Rates and add-ons: edit `server/pricing.js`. The site picks them up automatically.
- Photos: copy image files into `client/public/images/`, then set `image: "/images/your-file.jpg"`
  for each service in `client/src/components/Services.jsx` (and `src` on the hero `<Photo>` in `App.jsx`).
  Keep each photo under about 300 KB (resize to ~1200 px wide).
- Service areas: `client/src/components/Areas.jsx`.

## Run locally (three terminals)
```bash
# 1. Firestore emulator (needs the gcloud CLI)
gcloud emulators firestore start --host-port=localhost:8081

# 2. API on http://localhost:8080
cd server && npm install
FIRESTORE_EMULATOR_HOST=localhost:8081 GOOGLE_CLOUD_PROJECT=demo-inala JWT_SECRET=dev npm start

# 3. React dev server on http://localhost:5173 (proxies /api to the API)
cd client && npm install && npm run dev
```

## Deploy to Cloud Run
Replace `YOUR_PROJECT_ID`. Calgary has no GCP region, so Montreal (`northamerica-northeast1`) is used.

```bash
gcloud auth login
gcloud config set project YOUR_PROJECT_ID
REGION=northamerica-northeast1

# 1. Enable services
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  firestore.googleapis.com secretmanager.googleapis.com

# 2. Create the Firestore database (Native mode)
gcloud firestore databases create --location=$REGION

# 3. Create a signing secret for sessions
openssl rand -base64 48 | gcloud secrets create jwt-secret --data-file=-

# 4. Create a service account with only the access the site needs
gcloud iam service-accounts create inala-web --display-name="Inala website"
SA=inala-web@YOUR_PROJECT_ID.iam.gserviceaccount.com
gcloud projects add-iam-policy-binding YOUR_PROJECT_ID --member=serviceAccount:$SA --role=roles/datastore.user
gcloud secrets add-iam-policy-binding jwt-secret --member=serviceAccount:$SA --role=roles/secretmanager.secretAccessor

# 5. Build and deploy (run from this folder)
gcloud run deploy inala-web --source . --region $REGION \
  --service-account $SA \
  --set-secrets JWT_SECRET=jwt-secret:latest \
  --set-env-vars NODE_ENV=production \
  --allow-unauthenticated
```
The command prints the live URL. If asked to create an Artifact Registry repository, answer yes.

Custom domain:
```bash
gcloud beta run domain-mappings create --service inala-web --domain www.yourdomain.ca --region $REGION
```
Add the DNS records it prints at your registrar. HTTPS is set up automatically.

To update the site, edit the files and run the step 5 command again.

## Before going live
- Replace placeholder rates, photos, service areas, and contact details.
- Add email notifications for new quotes (see the TODO in `server/server.js`) and a password reset flow.
- Add a privacy policy page (PIPEDA applies to the personal information collected).
- Add a staff admin page to view and update quotes (stored in the `quotes` collection).
- Consider reCAPTCHA on sign-up, and `--min-instances=1` to avoid cold starts.

## Automatic deploys with GitHub Actions
The workflow in `.github/workflows/deploy-runner.yml` runs on GitHub:
- **Pull requests:** builds the React app and checks the server (no deploy).
- **Push to `main`:** builds, then builds a container image, pushes it to Artifact Registry, and deploys it to Cloud Run.
- **Manual run:** from the repository's Actions tab.

It signs in to Google Cloud with Workload Identity Federation, so no service account key file is stored in GitHub.
Do the steps in "Deploy to Cloud Run" above once first (they create Firestore, the `jwt-secret` secret, and the `inala-web` service account). Then:

```bash
PROJECT_ID=YOUR_PROJECT_ID
REGION=northamerica-northeast1
GITHUB_REPO=YOUR_GITHUB_USER_OR_ORG/YOUR_REPO_NAME
PROJECT_NUMBER=$(gcloud projects describe $PROJECT_ID --format='value(projectNumber)')

# 1. Enable services and create the Docker image repository
gcloud services enable iamcredentials.googleapis.com sts.googleapis.com
gcloud artifacts repositories create inala --repository-format=docker --location=$REGION

# 2. Create the deployer service account and give it only what it needs
gcloud iam service-accounts create github-deployer --display-name="GitHub deployer"
DEPLOY_SA=github-deployer@$PROJECT_ID.iam.gserviceaccount.com
gcloud projects add-iam-policy-binding $PROJECT_ID --member=serviceAccount:$DEPLOY_SA --role=roles/run.admin
gcloud projects add-iam-policy-binding $PROJECT_ID --member=serviceAccount:$DEPLOY_SA --role=roles/artifactregistry.writer
gcloud iam service-accounts add-iam-policy-binding inala-web@$PROJECT_ID.iam.gserviceaccount.com \
  --member=serviceAccount:$DEPLOY_SA --role=roles/iam.serviceAccountUser

# 3. Let only your GitHub repository sign in as that account
gcloud iam workload-identity-pools create github --location=global --display-name="GitHub"
gcloud iam workload-identity-pools providers create-oidc github-provider \
  --location=global --workload-identity-pool=github \
  --issuer-uri=https://token.actions.githubusercontent.com \
  --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository" \
  --attribute-condition="assertion.repository=='$GITHUB_REPO'"
gcloud iam service-accounts add-iam-policy-binding $DEPLOY_SA \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/attribute.repository/$GITHUB_REPO"

# 4. Print the two values to add to GitHub
echo "GCP_DEPLOY_SERVICE_ACCOUNT=$DEPLOY_SA"
echo "GCP_WORKLOAD_IDENTITY_PROVIDER=projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/providers/github-provider"
```

Then in GitHub open the repository's **Settings > Secrets and variables > Actions** and add:
- Secret `GCP_WORKLOAD_IDENTITY_PROVIDER` (the long provider path printed above)
- Secret `GCP_DEPLOY_SERVICE_ACCOUNT` (the `github-deployer@...` address)
- Variable `GCP_PROJECT_ID` (your project ID)

Optional: under **Settings > Environments**, open `production` (created on first run) and add required reviewers if you want to approve each deploy.
If you used a different region, repository name, or service name, change the `env:` block at the top of the workflow.
