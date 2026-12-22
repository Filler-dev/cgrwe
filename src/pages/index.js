import "../styles/global.css";
import "../components/icon/icon.js";
// Grid, palettes and export must be defined before the form, so that they are already
// listening when the form broadcasts its initial state.
import "../components/contrast-grid/contrast-grid.js";
import "../components/palettes/palettes.js";
import "../components/shared-palette/shared-palette.js";
import "../components/export/export.js";
import "../components/color-form/color-form.js";
import "../components/preferences/preferences.js";
import { qs } from "../shared/dom.js";
import { preferredLanguage, setLanguage } from "../shared/i18n.js";
import { keepFeedbackLinkCurrent } from "./feedback.js";

// Before the form starts, so the grid is drawn once, in the right language.
setLanguage(preferredLanguage());

const form = qs("cg-color-form");
form.start();

keepFeedbackLinkCurrent(qs(".cg-app__feedback"), form);
