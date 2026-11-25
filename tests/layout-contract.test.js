import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../src/styles.css", import.meta.url), "utf8");

test("application frame uses the dynamic viewport", () => {
  assert.match(css, /height:\s*100dvh/);
  assert.match(css, /height:\s*var\(--studyai-viewport-height,100dvh\)/);
  assert.match(css, /env\(safe-area-inset-top/);
  assert.match(css, /env\(safe-area-inset-bottom/);
});

test("bottom navigation stays in normal flex layout", () => {
  const nav = css.match(/\.bottom-nav\s*\{([^}]*)\}/)?.[1] ?? "";
  assert.match(nav, /flex:\s*0\s+0\s+auto/);
  assert.doesNotMatch(nav, /position:\s*fixed/);
  assert.doesNotMatch(nav, /position:\s*absolute/);
});

test("chat message history is the only vertically scrolling chat region", () => {
  const chat = css.match(/\.chat-screen\s*\{([^}]*)\}/)?.[1] ?? "";
  const messages = css.match(/\.chat-messages\s*\{([^}]*)\}/)?.[1] ?? "";
  const composer = css.match(/\.chat-compose-wrap\s*\{([^}]*)\}/)?.[1] ?? "";
  assert.match(chat, /display:\s*flex/);
  assert.match(chat, /flex-direction:\s*column/);
  assert.match(chat, /min-height:\s*0/);
  assert.match(messages, /flex:\s*1\s+1\s+auto/);
  assert.match(messages, /min-height:\s*0/);
  assert.match(messages, /overflow-y:\s*auto/);
  assert.match(composer, /flex:\s*0\s+0\s+auto/);
});

test("navigation and composer do not stack duplicate bottom safe-area offsets", () => {
  const nav = css.match(/\.bottom-nav\s*\{([^}]*)\}/)?.[1] ?? "";
  const composer = css.match(/\.chat-compose-wrap\s*\{([^}]*)\}/)?.[1] ?? "";
  assert.match(nav, /safe-bottom/);
  assert.doesNotMatch(composer, /safe-bottom/);
});


test("all signed-in scenes share exactly one top safe-area inset", () => {
  const frame = css.match(/\.app-frame\s*\{([^}]*)\}/)?.[1] ?? "";
  const screen = css.match(/\.screen-content\s*\{([^}]*)\}/)?.[1] ?? "";
  const chat = css.match(/\.chat-screen\s*\{([^}]*)\}/)?.[1] ?? "";
  const home = css.match(/\.home-header\s*\{([^}]*)\}/)?.[1] ?? "";
  assert.match(frame, /padding-top:\s*var\(--safe-top\)/);
  assert.doesNotMatch(screen, /safe-top/);
  assert.doesNotMatch(chat, /safe-top/);
  assert.doesNotMatch(home, /safe-top/);
});

test("one shared visual viewport measurement controls every app scene", async () => {
  const app = await readFile(new URL("../src/App.jsx", import.meta.url), "utf8");
  const shellRules = [...css.matchAll(/\.app-shell\s*\{([^}]*)\}/g)].map(match => match[1]);
  const heightRule = shellRules.filter(rule => /height:/.test(rule)).at(-1) ?? "";
  assert.match(heightRule, /position:\s*fixed/);
  assert.match(heightRule, /inset:\s*0\s+0\s+auto/);
  assert.match(heightRule, /height:\s*var\(--studyai-viewport-height,100dvh\)/);
  assert.match(app, /visualViewport/);
  assert.match(app, /studyai-viewport-height/);
  assert.doesNotMatch(app, /studyai-viewport-top|studyai-keyboard-inset|studyai-nav-height/);
  assert.doesNotMatch(css, /studyai-viewport-top|studyai-keyboard-inset|studyai-nav-height/);
  assert.match(app, /keyboardOpen/);
  assert.match(app, /\["app-shell", activePage === "chat" \? "chat-shell"/);
  assert.match(app, /activePage === "chat" && keyboardOpen \? "keyboard-open"/);
  assert.match(css, /\.app-shell\.chat-shell\.keyboard-open \.bottom-nav\s*\{\s*display:\s*none/);
});


test("chat composer stays in the flex column without positional keyboard transforms", () => {
  const composer = css.match(/\.chat-compose-wrap\s*\{([^}]*)\}/)?.[1] ?? "";
  assert.match(composer, /flex:\s*0\s+0\s+auto/);
  assert.doesNotMatch(composer, /transform:|position:\s*fixed|position:\s*absolute/);
});

test("primary navigation matches the five V1 destinations while My Page remains reachable from Home", async () => {
  const app = await readFile(new URL("../src/App.jsx", import.meta.url), "utf8");
  const nav = app.match(/const NAV_ITEMS = \[([\s\S]*?)\];/)?.[1] ?? "";
  for (const id of ["home", "questions", "study", "weak", "chat"]) {
    assert.match(nav, new RegExp('id: "' + id + '"'));
  }
  assert.doesNotMatch(nav, /id: "mypage"/);
  assert.match(app, /onNavigate\("mypage"\)/);
  assert.match(app, /activePage === "chat" \? <ChatScreen/);
});
