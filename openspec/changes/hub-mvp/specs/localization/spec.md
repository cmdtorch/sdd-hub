# Spec Delta

## Purpose

Every page of the Hub, for clients and developers, is available in Russian, English and Azerbaijani, with a language switch and a default taken from the browser.

## ADDED Requirements

### Requirement: Three interface languages
Every page, state, message and email of the Hub SHALL exist in Russian, English and Azerbaijani. Texts that come from the repository (questions, options, file names) and names entered by people SHALL be shown as written. Dates SHALL be written in the chosen language.

#### Scenario: Client page in Azerbaijani
- **WHEN** a client views a link page in Azerbaijani
- **THEN** every interface text of the page is Azerbaijani and the question texts are as uploaded

#### Scenario: Dates follow the language
- **WHEN** the language is English and a link is open until 19 December
- **THEN** the page says "Link open until 19 December"

### Requirement: Default language from the browser
On a first visit the language SHALL be the first of the browser's preferred languages among Russian, English and Azerbaijani; when none of them is preferred, English.

#### Scenario: Russian browser
- **WHEN** the browser prefers "ru-RU, en"
- **THEN** the page is shown in Russian

#### Scenario: Unsupported browser language
- **WHEN** the browser prefers only "de-DE"
- **THEN** the page is shown in English

### Requirement: Language switch
The client link page and every developer and admin page SHALL have a switch between RU, EN and AZ. The choice SHALL apply at once and be remembered in that browser for later visits.

#### Scenario: Client switches language
- **WHEN** a client presses "EN" on a Russian link page
- **THEN** the page is shown in English without losing the draft
- **AND** opening the link again in the same browser shows English

#### Scenario: Developer switches language
- **WHEN** a developer presses "AZ" on "My projects"
- **THEN** the developer pages are shown in Azerbaijani

### Requirement: Email language
A sign-in letter SHALL be in the language of the page it was requested from; an invitation in the language of the administrator who sent it.

#### Scenario: Invitation language
- **WHEN** an administrator using English invites maria@lumen.dev
- **THEN** the invitation letter is in English
