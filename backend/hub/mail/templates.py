"""Texts of the letters in the three languages. `{url}`, `{inviter}` are filled in."""

SIGN_IN = {
    "ru": {
        "subject": "Вход в Hub",
        "text": (
            "Здравствуйте!\n\n"
            "Чтобы войти в Hub, откройте ссылку:\n"
            "{url}\n\n"
            "Ссылка действует 24 часа и только один раз. "
            "Если вы не запрашивали вход, просто проигнорируйте это письмо.\n"
        ),
    },
    "en": {
        "subject": "Sign in to the Hub",
        "text": (
            "Hello,\n\n"
            "Open this link to sign in to the Hub:\n"
            "{url}\n\n"
            "The link works once and is valid for 24 hours. "
            "If you did not ask to sign in, ignore this letter.\n"
        ),
    },
    "az": {
        "subject": "Hub-a giriş",
        "text": (
            "Salam!\n\n"
            "Hub-a daxil olmaq üçün bu linki açın:\n"
            "{url}\n\n"
            "Link 24 saat ərzində və yalnız bir dəfə işləyir. "
            "Girişi siz istəməmisinizsə, bu məktubu nəzərə almayın.\n"
        ),
    },
}

INVITATION = {
    "ru": {
        "subject": "Приглашение в Hub",
        "text": (
            "Здравствуйте!\n\n"
            "{inviter} приглашает вас в Hub — сервис, где клиенты отвечают "
            "на уточняющие вопросы команды.\n\n"
            "Чтобы войти, откройте ссылку:\n"
            "{url}\n\n"
            "Ссылка действует 24 часа и только один раз. Потом входите через GitHub "
            "или запросите новую ссылку для входа: {login_url}\n"
        ),
    },
    "en": {
        "subject": "You are invited to the Hub",
        "text": (
            "Hello,\n\n"
            "{inviter} invited you to the Hub, where clients answer the team's "
            "clarifying questions.\n\n"
            "Open this link to sign in:\n"
            "{url}\n\n"
            "The link works once and is valid for 24 hours. After that, sign in with GitHub "
            "or ask for a new sign-in link: {login_url}\n"
        ),
    },
    "az": {
        "subject": "Hub-a dəvət",
        "text": (
            "Salam!\n\n"
            "{inviter} sizi Hub-a dəvət edir — müştərilərin komandanın dəqiqləşdirici "
            "suallarına cavab verdiyi xidmətə.\n\n"
            "Daxil olmaq üçün bu linki açın:\n"
            "{url}\n\n"
            "Link 24 saat ərzində və yalnız bir dəfə işləyir. Sonra GitHub ilə daxil olun "
            "və ya yeni giriş linki istəyin: {login_url}\n"
        ),
    },
}
