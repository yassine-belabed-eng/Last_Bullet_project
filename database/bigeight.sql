-- Schéma de la base SurfClean Tunisia.
-- À importer dans la base déjà créée : mysql -u bigeight -p bigeight < database/bigeight.sql
-- ATTENTION : supprime les tables existantes.
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS `FactCheck`, `DetectedProduct`, `UsedProduct`, `Activity`, `Product`, `Spot`, `User`;
SET FOREIGN_KEY_CHECKS = 1;
CREATE TABLE `User` (
  `us_email` varchar(128) PRIMARY KEY NOT NULL,
  `us_firstname` varchar(32) NOT NULL,
  `us_lastname` varchar(32) NOT NULL,
  `us_password` varchar(64) NOT NULL,
  `us_role` ENUM('user', 'admin') NOT NULL DEFAULT 'user'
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
CREATE TABLE `UserAchievement` (
  `us_email` varchar(128) NOT NULL,
  `ua_key` varchar(48) NOT NULL,
  `ua_progress` int(11) NOT NULL DEFAULT 0,
  `ua_target` int(11) NOT NULL,
  `ua_unlocked_at` datetime DEFAULT NULL,
  `ua_updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`us_email`, `ua_key`),
  FOREIGN KEY (`us_email`) REFERENCES `User` (`us_email`) ON DELETE CASCADE
);
CREATE TABLE `AdminAudit` (
  `aa_id` bigint NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `aa_admin_email` varchar(128) NOT NULL,
  `aa_action` varchar(48) NOT NULL,
  `aa_target` varchar(255) NOT NULL,
  `aa_details` varchar(255) NOT NULL,
  `aa_created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `aa_created_at` (`aa_created_at`)
);
-- Vérificateur IA : analyses de l'utilisateur (supprimées avec son compte)
CREATE TABLE `FactCheck` (
  `fc_id` bigint NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `us_email` varchar(128) NOT NULL,
  `fc_claim` varchar(2000) NOT NULL,
  `fc_lang` char(2) NOT NULL,
  `fc_score` tinyint unsigned NOT NULL,
  `fc_verdict` ENUM('fiable', 'trompeuse', 'a_verifier') NOT NULL,
  `fc_result` json NOT NULL,
  `fc_model` varchar(64) NOT NULL,
  `fc_web_search` tinyint(1) NOT NULL DEFAULT 0,
  `fc_created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `fc_user_date` (`us_email`, `fc_created_at`),
  FOREIGN KEY (`us_email`) REFERENCES `User` (`us_email`) ON DELETE CASCADE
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
