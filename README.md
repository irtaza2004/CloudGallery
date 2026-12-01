# CloudGallery

A serverless, cloud-native photo management application built with **React**, **TypeScript**, and **Vite**, powered by **AWS Amplify Gen 3** (`ap-south-1`).

- **Live Application:** https://cloudgallery.amplify.app/
- **AWS Region:** Asia Pacific (Mumbai) — `ap-south-1`

## Features & AWS Architecture

- **Frontend Hosting:** Built and deployed over HTTPS via **AWS Amplify Hosting** from `main`.
- **Authentication & RBAC:** Federated **Google OAuth 2.0** sign-in via **Amazon Cognito** (`ap-south-1_qkKLo37t9`) with group-based access control (`Admins` and `Users`).
- **API & Metadata Persistence:** **AWS AppSync (GraphQL)** backed by **Amazon DynamoDB** (`Photo` model storing `id`, `title`, `s3Key`, and `owner`).
- **Object Storage:** Direct, IAM-scoped image uploads and deletions in **Amazon S3** (`cloudGalleryStorage`).
- **Observability:** Runtime execution logs, invocation/error metrics, and proactive alerting (`CloudGallery-Lambda-Error-Alarm`) in **Amazon CloudWatch**.

## CI/CD & DevSecOps (`.github/workflows/ci.yml`)

Every push and pull request to `main` automatically runs:
1. **Linting & Build:** ESLint (`npm run lint`) and TypeScript + Vite production build (`npm run build`).
2. **Dependency Audit:** Vulnerability scanning via `npm audit --audit-level=high`.
3. **Secret Scanning:** Full-history credential detection via **Gitleaks**.
4. **Static Analysis (SAST):** Automated JavaScript/TypeScript security analysis via **GitHub CodeQL**.

## Local Development

```bash
npm install
npm run dev
