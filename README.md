# Tiny Post Office

A writing game for young children, played on paper. Someone in town asks for a letter, a word or a short sentence. The child writes it in boxes on a printed card, shows the card to the tablet's camera, and the mail truck delivers it.

**Play it:** https://amdelaney95-ux.github.io/Tiny-Post-Office/

## Before you play

Tap **Print cards** on the title screen, or open [the PDF](Tiny-Post-Office-cards.pdf). Page 1 explains how to play, page 2 is the word card and page 3 is the note card for sentences. Any color of marker works. In dim light, a dark one reads best.

## Install it

Open the site in Chrome or Edge and choose **Install** or **Add to Home screen**. After one visit online, it plays without internet. The first time the mailbox is tapped, allow the camera.

## Privacy

The camera runs only after the mailbox is tapped, and all the reading happens on the device. Nothing is uploaded. Pictures are kept only if a grown-up saves them in the letter test, and they stay on that device. This repo holds no family handwriting, photos or names.

## Grown-ups area

Hold the gear and answer the multiplication question. It has the letter test, camera settings, practice list and players.

## Updating it

This repo is a copy of the `app` folder in the `tiny-post-office` project, plus this README. Change the project first, raise `VERSION` in `app/sw.js`, run `node tools/list_files.mjs`, then copy `app` here.

## Credits

- Letter reader trained on EMNIST handwritten characters, from NIST Special Database 19 (Cohen, Afshar, Tapson and van Schaik, 2017), and on simulated children's letters.
- Baloo 2 and Nunito fonts, SIL Open Font License.
