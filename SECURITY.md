# Security Policy

## Supported Versions

We currently support the following versions of payments.mojo with security updates:

| Version | Supported          |
| ------- | ------------------ |
| 0.3.x   | :white_check_mark: |
| < 0.3   | :x:                |

## Reporting a Vulnerability

If you discover a security vulnerability in payments.mojo, please report it responsibly:

1. **Do NOT** open a public GitHub issue
2. Email security concerns to: security@mojo-institut.de
3. Include:
   - Description of the vulnerability
   - Steps to reproduce
   - Potential impact
   - Suggested fix (if available)

## Security Best Practices

### API Keys
- Never commit API keys to version control
- Rotate API keys regularly
- Use different keys for development and production
- Store keys securely (environment variables, secret management)

### Environment Variables
- Use strong, unique values for all secrets
- Never use default values in production
- Rotate secrets regularly
- Use `.env.example` as template, never commit `.env`

### Database
- Use strong database passwords
- Enable SSL/TLS for database connections in production
- Regularly backup database
- Use connection pooling with appropriate limits

### Dependencies
- Regularly update dependencies (`npm audit`)
- Review security advisories
- Use `npm audit fix` for known vulnerabilities

### Deployment
- Use HTTPS/TLS for all connections
- Configure proper CORS policies
- Enable rate limiting
- Use security headers (Helmet)
- Monitor logs for suspicious activity

## Security Features

payments.mojo includes the following security features:

- ✅ API Key Authentication
- ✅ Rate Limiting
- ✅ Helmet Security Headers
- ✅ Input Sanitization
- ✅ SQL Injection Prevention (Parameterized Queries)
- ✅ XSS Protection
- ✅ CORS Configuration
- ✅ Secrets Validation on Startup
- ✅ Secure Cookie Handling

## Known Security Considerations

- Webhook endpoints require proper signature verification
- Multi-tenancy isolation relies on proper API key scoping
- Stripe Connect requires proper webhook signature validation



