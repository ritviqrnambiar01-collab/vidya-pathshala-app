VIDYA PATHSHALA — WEBSITE BUILD

Files:
- index.html, app.js, styles embedded in index.html
- study_data.json: Claude's Class 1–9 quick revision material + existing detailed Class 10 notes
- formulas.json: combined formula data
- quiz_class10.json: supplied 101-question Class 10 bank + exam-pattern reference
- quiz_samples.json: 40 sample quiz questions for Classes 1–10.
- textbooks.json: all 49 textbook links preserved from the previously supplied index.html
- manifest.json, sw.js, icon.svg: PWA/offline support

HOW TO USE
1. Upload every file in this folder to the root of your GitHub Pages repository (replace the old website files after keeping a backup).
2. Keep the JSON files beside index.html. Do not place textbook PDFs in the repository.
3. Commit and push. Open the GitHub Pages website.
4. For local preview, use VS Code Live Server or another local web server. Opening index.html directly as file:// may prevent JSON loading.

CONTENT NOTES
- Classes 1–9 are quick revision cards, not verified exact textbook chapter matches.
- Class 10 uses the previously supplied detailed study_data.json content.
- Kannada interface labels are translated; most study content is still English where Kannada source fields are empty.
- Classes 1–9 quizzes combine the 40 supplied sample questions with questions generated directly from revision points. Class 10 quiz bank has 101 supplied questions (Maths 32, Science 30, Social Science 29, Kannada 10). It is marked as needing verification.
- SSLC exam-pattern data is a supplied reference, not independently verified. Practice mode does not reproduce a full written exam.
- Textbook links remain external; PDFs are not bundled or downloaded into the website.
- Offline caching starts after the site is opened online once. First-time loading of the files requires a connection.


KANNADA SUPPORT UPDATE
- Added kannada_pack.json from the supplied Kannada pack.
- Added a searchable English-to-Kannada glossary containing 152 terms.
- The 40 supplied Brain Break quiz questions now display Kannada question/options/tips when Kannada is selected, for the matching sample quiz set.
- The Class 10 101-question bank and main revision notes remain English where matching Kannada translations were not supplied.
- The Kannada pack states that a Kannada-medium teacher/native speaker should review it before public educational use.
