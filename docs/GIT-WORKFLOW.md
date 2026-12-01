# Git workflow след обратната връзка от SoftArt

SoftArt препоръчва **един логичен commit след всяка завършена функционалност**, а не един голям commit. Ако добавяш това обновление като едно готово ZIP върху локалния проект, Git няма история на отделните междинни етапи. Не представяй фиктивни комити като изпълнени.

При следваща разработка работи в отделен branch, например `feedback/softart-improvements`, и създавай последователно:

1. `feat(tools): add usage, examples, tags and private screenshots`
2. `fix(moderation): show rejection reason and enable resubmission`
3. `feat(admin): add user management and searchable audit log`
4. `test: cover feedback workflows and document build results`
5. `docs: update README, security guidance and repository hygiene`

Преди всеки комит изпълнявай `git diff --check`, преглеждай `git diff` и проверявай `git status`. **Никога не добавяй** `.env`, реални ключове, `backend/vendor`, `frontend/node_modules`, `frontend/.next`, тестови бази и backup файлове. Примерни команди от директорията на проекта:

```bash
git status
git diff --check
git add backend/app frontend/src README.md docs
git diff --cached --stat
git commit -m "feat: improve Team AI Hub after SoftArt review"
```

Последният пример е за вече сглобено обновление; той не представлява пет отделни комита. При изпращане на репозитория към SoftArt провери дали има само твоите изходни файлове и дали `.env` остава игнориран.
