/* 页面 DOM 小工具与资产根地址。 */
export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

// 资产目录跟随模块位置（prototype/park-3d/assets），页面放根目录 index.html 或 prototype/park-3d.html 均可
const SELF_DIR = import.meta.url.split("/").slice(0, -1).join("/") + "/";
export const ASSET_BASE = new URL(import.meta.env.PROD ? "../" : "../assets/", SELF_DIR).href;