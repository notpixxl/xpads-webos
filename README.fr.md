# xPads pour webOS

Appairer une manette Xbox Bluetooth avec une télé LG webOS rootée et la garder connectée, pour
jouer avec [Moonlight](https://github.com/mariotaku/moonlight-tv) ou toute autre application.

*[English version](README.md)*

## Fonctions

- **Appairer et connecter** en un bouton, avec nouvelles tentatives automatiques.
- **Connexion automatique** : un service lancé au démarrage reconnecte la manette, la réappaire
  quand elle est mise en mode appairage, et débloque le Bluetooth de la télé s'il reste coincé.
- **Niveau de batterie** de la manette.
- **Test des boutons**, sticks et gâchettes en direct, et test des vibrations (moteur fort, moteur
  léger, gâchettes).
- **Navigation dans la télé à la manette** (optionnelle) : croix / stick gauche = flèches, A = OK,
  B = Retour, bouton Xbox = Accueil. Elle est coupée quand un jeu est au premier plan.

## Prérequis

- Une télé LG webOS **rootée** avec le [Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel).
- Une manette Xbox sans fil Bluetooth.

Testé sur une seule configuration : **LG OLED C9 (2019), webOS 4.10.2**, manette modèle 1708.

Interface en **français et en anglais** : elle suit la langue de la télé, et le bouton en haut à droite
permet de changer.

## Installation

Dans le Homebrew Channel : **Settings → Add repository**, puis saisir

```
https://raw.githubusercontent.com/notpixxl/xpads-webos/main/repo/apps.json
```

et installer **xPads** depuis la liste des applications.

Installation manuelle : le fichier `.ipk` se trouve dans le dossier [`repo/`](repo).

## Utilisation

1. Ouvrir xPads, « Choisir une autre manette », mettre la manette en mode appairage (logo qui
   clignote vite) et la sélectionner.
2. « Appairer et connecter ». Le logo devient fixe.
3. Activer la connexion automatique.

Tant que la télé reste allumée, la manette se reconnecte seule avec le bouton Xbox. **Après chaque
extinction de la télé, il faut maintenir à nouveau le bouton d'appairage** : le service s'occupe du
reste.

## Limites connues

- Nouvel appairage nécessaire après chaque mise en veille de la télé (limite du Bluetooth de LG).
- La manette peut se figer en jeu (logo fixe, plus de réponse). Observé avec les vibrations
  activées, cause encore à l'étude ; éteindre et rallumer la manette la débloque.
- Le stick ne navigue pas dans les menus de Moonlight (la croix fonctionne).
- Une seule manette gérée.

## Désinstallation

Choisir « Désactiver la connexion automatique » avant de désinstaller l'application.

Le détail de ce que fait l'application sur la télé, la configuration et la fabrication du paquet
sont décrits dans la [version anglaise](README.md).

## Licence

[MIT](LICENSE). Projet sans lien avec LG ni Microsoft.
