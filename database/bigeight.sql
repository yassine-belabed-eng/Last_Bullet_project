-- Schéma de la base SurfClean Tunisia.
-- À importer dans la base déjà créée : mysql -u bigeight -p bigeight < database/bigeight.sql
-- ATTENTION : supprime les tables existantes.
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS `DetectedProduct`, `UsedProduct`, `Activity`, `Product`, `Spot`, `User`;
SET FOREIGN_KEY_CHECKS = 1;
CREATE TABLE `User` (
  `us_email` varchar(128) PRIMARY KEY NOT NULL,
  `us_firstname` varchar(32) NOT NULL,
  `us_lastname` varchar(32) NOT NULL,
  `us_password` varchar(64) NOT NULL
);
CREATE TABLE `Spot` (
  `sp_id` int(11) PRIMARY KEY NOT NULL AUTO_INCREMENT,
  `sp_name` varchar(64) NOT NULL,
  `sp_address` varchar(126) NOT NULL,
  -- nom normalisé (voir utils/slug.js) : empêche « La Marsa » / « la marsa »
  `sp_slug` varchar(64) UNIQUE
);
CREATE TABLE `Activity` (
  `ac_id` int(11) PRIMARY KEY NOT NULL AUTO_INCREMENT,
  `sp_id` int(11) NOT NULL,
  `us_email` varchar(128) NOT NULL,
  `ac_startDate` varchar(12) NOT NULL,
  `ac_endDate` varchar(12) NOT NULL,
  `ac_nbBathers` int(11),
  `ac_nbFishingBoat` int(11),
  `ac_nbPleasureBoat` int(11),
  `ac_nbSailBoat` int(11)
);
CREATE TABLE `UsedProduct` (
  `ac_id` int(11) NOT NULL,
  `pr_id` int(11) NOT NULL,
  PRIMARY KEY (`ac_id`, `pr_id`)
);
CREATE TABLE `Product` (
  `pr_id` int(11) PRIMARY KEY NOT NULL AUTO_INCREMENT,
  `pr_name` varchar(128) NOT NULL,
  -- utilise : produit utilisé par le surfeur ; detecte : pollution observée
  `pr_category` ENUM('utilise', 'detecte') NOT NULL DEFAULT 'utilise'
);
-- Pollutions observées pendant une activité (commentaire libre pour « Autre »)
CREATE TABLE `DetectedProduct` (
  `ac_id` int(11) NOT NULL,
  `pr_id` int(11) NOT NULL,
  `dp_comment` varchar(255),
  -- modération : un commentaire n'est affiché publiquement qu'une fois « publie »
  `dp_comment_status` ENUM('en_attente', 'publie', 'rejete') NOT NULL DEFAULT 'en_attente',
  PRIMARY KEY (`ac_id`, `pr_id`)
);
ALTER TABLE `Activity`
ADD FOREIGN KEY (`us_email`) REFERENCES `User` (`us_email`);
ALTER TABLE `Activity`
ADD FOREIGN KEY (`sp_id`) REFERENCES `Spot` (`sp_id`);
ALTER TABLE `UsedProduct`
ADD FOREIGN KEY (`pr_id`) REFERENCES `Product` (`pr_id`);
ALTER TABLE `UsedProduct`
ADD FOREIGN KEY (`ac_id`) REFERENCES `Activity` (`ac_id`);
ALTER TABLE `DetectedProduct`
ADD FOREIGN KEY (`pr_id`) REFERENCES `Product` (`pr_id`);
ALTER TABLE `DetectedProduct`
ADD FOREIGN KEY (`ac_id`) REFERENCES `Activity` (`ac_id`);
