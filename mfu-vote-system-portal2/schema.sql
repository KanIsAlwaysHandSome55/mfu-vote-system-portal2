-- Create Database
CREATE DATABASE IF NOT EXISTS mfu_vote;
USE mfu_vote;

-- Registration Keys Table
CREATE TABLE IF NOT EXISTS registration_keys (
    id VARCHAR(255) PRIMARY KEY,
    code VARCHAR(50) UNIQUE NOT NULL,
    type ENUM('Voter', 'Candidate') NOT NULL,
    used BOOLEAN DEFAULT FALSE,
    used_by VARCHAR(255),
    used_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Users Table (Voters & Candidates)
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(255) PRIMARY KEY, -- Citizen ID for Voters, Username for Candidates
    username VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    password VARCHAR(255) NOT NULL,
    type ENUM('Voter', 'Candidate') NOT NULL,
    status ENUM('Active', 'Inactive') DEFAULT 'Active',
    citizen_id VARCHAR(20),
    laser_id VARCHAR(20),
    registered_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Votes Table
CREATE TABLE IF NOT EXISTS votes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    voter_id VARCHAR(255),
    candidate_id VARCHAR(255),
    voted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (voter_id) REFERENCES users(id),
    FOREIGN KEY (candidate_id) REFERENCES users(id)
);

-- Candidate Profiles Table
CREATE TABLE IF NOT EXISTS candidate_profiles (
    user_id VARCHAR(255) PRIMARY KEY,
    party_name VARCHAR(255),
    faculty VARCHAR(255),
    policy TEXT,
    profile_image LONGTEXT,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Candidate Experiences Table
CREATE TABLE IF NOT EXISTS candidate_experiences (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id VARCHAR(255) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    image_url LONGTEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
