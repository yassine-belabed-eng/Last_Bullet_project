// À importer EN PREMIER dans chaque fichier de test : configure
// l'environnement avant le chargement de l'application.
process.env.PRIVATE_TOKEN_KEY = "cle-de-test-uniquement-0123456789abcdef";
process.env.JWT_EXPIRES_IN = "2h";
process.env.BDM_SSO_SECRET = "cle-integration-test-uniquement-fedcba9876543210";
process.env.AUTH_RATE_LIMIT = "1000";
process.env.CORS_ORIGIN = "http://localhost:5173,http://localhost:12000";

// Tests indépendants du .env local : pas de proxy ni d'informations légales
delete process.env.TRUST_PROXY;
for (const name of Object.keys(process.env).filter((n) => n.startsWith("LEGAL_"))) {
  delete process.env[name];
}
