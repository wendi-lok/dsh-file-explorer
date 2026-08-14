# dsh-file-explorer 鈥?marketplace submission kit

Ready to list on the **DSH plugin market**
([awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 鈫?served inside DSH via [dsh-market](https://github.com/dsh-market/dsh-market)).

## What is prepared

- `package.json` 鈥?market-ready manifest (`dsh.bundle.patch` 鈫?`cordis.patch.yml`,
  `dsh.client` browser half, `files`, `keywords`, real `repository`/`homepage`/`bugs`);
- `cordis.patch.yml` 鈥?the bundle patch layer;
- `LICENSE` (MIT);
- verified: with the package in `dsh.profile.bundles`, `--dump-config` composes the
  `file-explorer` row from the package patch;
- local git repo with the first commit (`git log`), author set to
  `wendi-lok <100419386+wendi-lok@users.noreply.github.com>`.

## Remaining steps (need GitHub interaction)

### 1. Create the repo and push

Create **`dsh-file-explorer`** on GitHub (public), then:

```sh
git remote add origin https://github.com/wendi-lok/dsh-file-explorer.git
git push -u origin main
```

### 2. Add topics

On the repo home page 鈫?鈿?鈫?Topics: add **`dsh-plugin`** (required), plus
`deepseek-harness`, `dsh`.

### 3. (Optional) publish to npm

```sh
npm publish
```

### 4. Open a PR to awesome-dsh-plugin/awesome-dsh-plugin

Apply `pr-readmes.patch` (generated in this repo) on a fork, or paste these
exact lines:

**`README.md` 鈫?`### UI Enhancements`:**

```markdown
- [wendi-lok/dsh-file-explorer](https://github.com/wendi-lok/dsh-file-explorer) - File directory card in the left sidebar: arrow-expand tree, drive-selection page, wheel-scrollable breadcrumbs, and a full-screen toggle that tracks the sidebar width.
```

**`README.zh.md` 鈫?`### 馃帹 UI 澧炲己`:**

```markdown
- [wendi-lok/dsh-file-explorer](https://github.com/wendi-lok/dsh-file-explorer) - 宸︿晶杈规爮鏂囦欢鐩綍鍗＄墖锛氱澶村睍寮€鏍戝舰鐩綍銆佸弻鍑昏繘鍏ユ枃浠跺す銆佹鐢佃剳纾佺洏閫夋嫨銆佸彲婊氬姩鐨勫畬鏁磋矾寰勯摼銆佷竴閿叏灞忓苟闅忎晶杈规爮缂╂斁銆?```

Fastest PR route: fork 鈫?create branch 鈫?apply `pr-readmes.patch` (`git apply`) 鈫?push 鈫?compare URL:
`https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/compare/main...wendi-lok:add-dsh-file-explorer?expand=1`

### 5. Done

Market CI refreshes `plugins.json` daily. Users install via:

```sh
dsh plugin --profile web add github:wendi-lok/dsh-file-explorer
# or: 璁剧疆 鈫?鎻掍欢甯傚満 鈫?涓€閿畨瑁?```

## Note on the provided token

The fine-grained PAT scoped to `image2html` / `mygame` could not create the new
repo or fork the registry (403s) 鈥?that is a token-scope limit, not a code issue.
**Revoke that token** (Settings 鈫?Developer settings 鈫?Personal access tokens) since
it was shared in chat.
