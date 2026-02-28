# Contributing to payments.mojo

Thank you for your interest in contributing to payments.mojo! This document provides guidelines and instructions for contributing.

## Code of Conduct

- Be respectful and inclusive
- Focus on constructive feedback
- Follow the project's coding standards

## Getting Started

1. Fork the repository
2. Clone your fork: `git clone https://github.com/YOUR_USERNAME/payments.mojo.git`
3. Create a branch: `git checkout -b feature/your-feature-name`
4. Make your changes
5. Test your changes
6. Commit: `git commit -m "feat: Add your feature"`
7. Push: `git push origin feature/your-feature-name`
8. Open a Pull Request

## Development Setup

```bash
# Install dependencies
npm install

# Setup environment
cp .env.example .env
# Edit .env with your configuration

# Run database migrations
npm run migrate

# Start development server
npm run dev
```

## Coding Standards

### TypeScript
- Use TypeScript strict mode
- Prefer interfaces over types for object shapes
- Use explicit return types for functions
- Avoid `any` type

### Code Style
- Follow existing code patterns
- Use meaningful variable and function names
- Add comments for complex logic
- Keep functions focused and small

### Git Commits
Follow [Conventional Commits](https://www.conventionalcommits.org/):

- `feat:` New feature
- `fix:` Bug fix
- `docs:` Documentation changes
- `style:` Code style changes (formatting, etc.)
- `refactor:` Code refactoring
- `test:` Adding or updating tests
- `chore:` Maintenance tasks

Example: `feat: Add invoice PDF export`

## Testing

- Write tests for new features
- Ensure all tests pass: `npm test`
- Aim for meaningful test coverage

## Pull Request Process

1. Update README.md if needed
2. Update CHANGELOG.md with your changes
3. Ensure all tests pass
4. Ensure code follows style guidelines
5. Request review from maintainers

## Project Structure

```
payments.mojo/
├── src/
│   ├── api/          # API routes and controllers
│   ├── domains/      # Business logic domains
│   ├── infrastructure/ # Infrastructure (DB, logging, etc.)
│   └── utils/        # Utility functions
├── tests/            # Test files
├── docs/             # Documentation
└── docker-compose.yml
```

## Questions?

Feel free to open an issue for questions or discussions about contributions.



