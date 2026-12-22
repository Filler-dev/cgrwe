import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { setLanguage } from "../../src/shared/i18n.js";
import { enterColors, mountApp, qs, qsa, rowHexes } from "./app.js";

let files;

beforeEach(async () => {
  files = [];
  vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
    files.push({ blob });
    return "blob:test";
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () {
    files.at(-1).name = this.download;
  });
  mountApp();
  enterColors("#FFFFFF; White\n#767676; Gray\n");
  await expect.poll(rowHexes).toHaveLength(2);
});

afterEach(() => {
  vi.mocked(URL.createObjectURL).mockRestore();
  vi.mocked(HTMLAnchorElement.prototype.click).mockRestore();
});

async function exportAs(format) {
  const count = files.length;
  qs(`.cg-export__button[data-format="${format}"]`).click();
  await expect.poll(() => files.length).toBe(count + 1);
  return files.at(-1);
}

describe("export", () => {
  test("downloads the colors as CSS", async () => {
    const { blob, name } = await exportAs("css");
    expect(name).toBe("contrast-grid.css");
    expect(await blob.text()).toBe(":root {\n  --color-white: #FFFFFF;\n  --color-gray: #767676;\n}\n");
  });

  test("leaves out hidden levels", async () => {
    qs("#cg-color-form__show-contrast--aa").click();
    const { blob } = await exportAs("json");
    expect(JSON.parse(await blob.text()).combinations).toEqual([]);
  });

  test("writes CSV in the current language", async () => {
    setLanguage("de");
    const { blob } = await exportAs("csv");
    expect(await blob.text()).toContain("Gray;#767676;White;#FFFFFF;4,54;AA");
  });

  test("draws the grid as PNG", async () => {
    const { blob, name } = await exportAs("png");
    expect(name).toBe("contrast-grid.png");
    expect(blob.type).toBe("image/png");
    const { width, height } = await createImageBitmap(blob);
    expect([width, height]).toEqual([936, 544]);
  });

  test("is disabled without colors", async () => {
    enterColors("");
    await expect.poll(rowHexes).toEqual([]);
    expect(qsa("[data-format]").every((button) => button.disabled)).toBe(true);
  });
});
