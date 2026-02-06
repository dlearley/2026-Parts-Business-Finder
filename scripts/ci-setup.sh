#!/bin/bash
set -e

echo "Setting up local CI environment..."

# Check for act installation
if ! command -v act &> /dev/null
then
    echo "act could not be found. Please install it to run GitHub Actions locally."
    echo "Visit: https://github.com/nektos/act"
    exit 1
fi

# Generate dummy .secrets file for act
if [ ! -f .secrets ]; then
    echo "Creating .secrets file for local testing..."
    cat <<EOF > .secrets
SNYK_TOKEN=dummy_token
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/dummy
GITHUB_TOKEN=dummy_token
EOF
    echo ".secrets file created. Please update it with real values if needed."
fi

echo "CI setup complete."
