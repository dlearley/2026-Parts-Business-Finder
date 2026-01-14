# API Testing Tools

## Sandbox Environment
We provide a sandbox environment for testing your integration without affecting production data.
URL: `https://sandbox-api.partsfinder.com`

## Postman Collection
You can download our Postman collection to quickly test all API endpoints.
[Download Postman Collection](/postman-collection.json)

## CLI Tools
You can use `curl` to test the API from your terminal.

Example:
```bash
curl -X GET "https://api.partsfinder.com/v1/search?q=engine" \
     -H "X-API-Key: YOUR_API_KEY"
```

## Testing Webhooks
You can use the [Webhook Test Console](/app/account/webhooks) to trigger test events and verify your endpoint receives them correctly.
