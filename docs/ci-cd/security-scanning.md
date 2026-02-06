# Security Scanning

Our CI/CD pipeline integrates several security tools to ensure the codebase and artifacts are secure.

## Static Application Security Testing (SAST)
We use ESLint with security plugins and Snyk for SAST. This helps identify potential vulnerabilities in the source code.

## Dependency Scanning
- **npm audit**: Checked during the CI process.
- **Snyk**: Scans for known vulnerabilities in third-party dependencies.

## Container Scanning
**Trivy** scans our Docker images for OS and library vulnerabilities. It is configured to fail the build if CRITICAL or HIGH vulnerabilities are found.

## Dynamic Application Security Testing (DAST)
**OWASP ZAP** runs against the staging environment after deployment to identify runtime vulnerabilities.

## Software Bill of Materials (SBOM)
We generate an SBOM for every release using **Syft** (via `anchore/sbom-action`).
