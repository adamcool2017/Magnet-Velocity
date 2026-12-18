
"use strict";

// ======================================
// MAGNET VELOCITY
// Official Documentation Website
// Made by Adam Sayed Ali
// ======================================

const GITHUB_USERNAME = "adamcool2017";
const GITHUB_REPOSITORY = "Magnet-Velocity";

const GITHUB_REPOSITORY_URL =
    `https://github.com/${GITHUB_USERNAME}/${GITHUB_REPOSITORY}`;

const GITHUB_README_URL =
    `${GITHUB_REPOSITORY_URL}#readme`;

// Automatically update copyright year.
const yearElement = document.getElementById("year");

if (yearElement) {
    yearElement.textContent = new Date().getFullYear();
}

// Update GitHub repository links.
document.querySelectorAll('a[href*="github.com/adamcool2017/"]').forEach(link => {
    link.href = GITHUB_REPOSITORY_URL;
});

// Set README link if an element uses this ID.
const readmeLink = document.getElementById("readme-link");

if (readmeLink) {
    readmeLink.href = GITHUB_README_URL;
}

// Smooth documentation navigation.
document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener("click", event => {

        const targetId = link.getAttribute("href");

        if (!targetId || targetId === "#") {
            return;
        }

        const target = document.querySelector(targetId);

        if (target) {
            event.preventDefault();

            target.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

            history.replaceState(null, "", targetId);
        }
    });
});

console.log("MAGNET VELOCITY Documentation loaded.");
console.log("GitHub repository:", GITHUB_REPOSITORY_URL);
console.log("Logo file: logo.png");
