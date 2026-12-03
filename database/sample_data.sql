-- Données de démonstration uniquement (environnement local, ne représentent pas des mesures officielles).
-- Les trois comptes de test ont le mot de passe « 1234 » (stocké haché avec bcrypt).
INSERT INTO `Product` (`pr_name`, `pr_category`)
VALUES ("Crème solaire", "utilise"),
    ("Parfum / Déodorant", "utilise"),
    ("Crème hydratante", "utilise"),
    ("Maquillage", "utilise"),
    ("Essence", "utilise"),
    ("Cigarette", "detecte"),
    ("Engrais / pesticides", "detecte"),
    ("Peintures", "detecte"),
    ("Autre", "detecte");
INSERT INTO `User` (
        `us_firstname`,
        `us_lastname`,
        `us_email`,
        `us_password`
    )
VALUES (
        'François',
        'Poguet',
        'francois@poguet.com',
        '$2a$12$nJFR6P6T6Uk1dZ19WvTM4eIJm/T.ZixVOgsetXVHQFOMBzavc6Ujy'
    ),
    ('Nath', 'Houn', 'nath@houn.fr', '$2a$12$nJFR6P6T6Uk1dZ19WvTM4eIJm/T.ZixVOgsetXVHQFOMBzavc6Ujy'),
    ('Loic', 'GrandPerrin', 'loic@gmail.com', '$2a$12$nJFR6P6T6Uk1dZ19WvTM4eIJm/T.ZixVOgsetXVHQFOMBzavc6Ujy');
-- Spots côtiers tunisiens de démonstration
INSERT INTO `Spot` (`sp_name`, `sp_address`, `sp_slug`)
VALUES ("La Marsa", "Plage de La Marsa, Tunis", "la-marsa"),
    ("Gammarth", "Côte de Gammarth, Tunis", "gammarth"),
    ("Bizerte", "Plage de Sidi Salem, Bizerte", "bizerte"),
    ("Hammamet", "Plage d'Hammamet, Nabeul", "hammamet"),
    ("Djerba", "Plage de Sidi Mahrez, Djerba", "djerba");
INSERT INTO `Activity`(
        `sp_id`,
        `us_email`,
        `ac_startDate`,
        `ac_endDate`,
        `ac_nbBathers`,
        `ac_nbFishingBoat`,
        `ac_nbPleasureBoat`,
        `ac_nbSailBoat`
    )
VALUES (
        1,
        'nath@houn.fr',
        '202003081000',
        '202003081400',
        7,
        2,
        1,
        5
    ),
    (
        3,
        'nath@houn.fr',
        '202003101000',
        '202003101430',
        3,
        3,
        4,
        0
    ),
    (
        4,
        'francois@poguet.com',
        '202003081700',
        '202003082000',
        2,
        2,
        1,
        3
    );
INSERT INTO `UsedProduct` (`ac_id`, `pr_id`)
VALUES (1, 1),
    (1, 2),
    (1, 3),
    (2, 2),
    (2, 5),
    (3, 1),
    (3, 2);
-- Pollutions observées (Cigarette = 6, Engrais = 7, Autre = 9)
INSERT INTO `DetectedProduct` (`ac_id`, `pr_id`, `dp_comment`)
VALUES (1, 6, NULL),
    (2, 6, NULL),
    (2, 9, "Filet de pêche abandonné"),
    (3, 7, NULL);