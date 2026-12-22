const Joi = require('joi');

const { prisma } = require('../lib/prisma');
const { hash } = require('../src/utils/password.util');

const adminSchema = Joi.object({
    ADMIN_EMAIL: Joi.string().trim().lowercase().email().required(),
    ADMIN_PASSWORD: Joi.string().min(8).required(),
    ADMIN_NAME: Joi.string().trim().min(2).max(100).default('Administrateur'),
}).unknown();

/**
 * Valide et normalise les variables d'environnement du compte administrateur.
 */
const parseAdminConfig = (env = process.env) => {
    const { error, value } = adminSchema.validate(env, {
        abortEarly: false,
        convert: true,
    });

    if (error) {
        const details = error.details.map((detail) => `  - ${detail.message}`).join('\n');

        throw new Error(`Configuration du seed invalide:\n${details}`);
    }

    return {
        email: value.ADMIN_EMAIL,
        password: value.ADMIN_PASSWORD,
        name: value.ADMIN_NAME,
    };
};

/**
 * Crée le premier compte ADMIN vérifié s'il n'existe pas déjà (idempotent).
 */
const seedAdmin = async (env = process.env, client = prisma) => {
    const { email, password, name } = parseAdminConfig(env);
    const existing = await client.user.findUnique({ where: { email } });

    if (existing) {
        return {
            created: false,
            user: {
                id: existing.id,
                name: existing.name,
                email: existing.email,
                role: existing.role,
                emailVerified: existing.emailVerified,
            },
        };
    }

    const passwordHash = await hash(password);
    const user = await client.user.create({
        data: {
            name,
            email,
            passwordHash,
            role: 'ADMIN',
            emailVerified: true,
        },
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
            emailVerified: true,
        },
    });

    return { created: true, user };
};

const runSeed = async () => {
    try {
        const { created, user } = await seedAdmin();

        if (created) {
            console.log(`Compte administrateur créé : ${user.email}`);
        } else {
            console.log(`Compte administrateur déjà présent : ${user.email}`);
        }
    } finally {
        await prisma.$disconnect();
    }
};

if (require.main === module) {
    runSeed().catch((error) => {
        console.error(error.message);
        process.exitCode = 1;
    });
}

module.exports = { parseAdminConfig, seedAdmin };
