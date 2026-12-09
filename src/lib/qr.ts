import "server-only";
import QRCode from "qrcode";

export const qrUrl = (host: string, code: string) => `${host.replace(/\/$/, "")}/q/${code}`;

/** SVG string untuk dicetak / ditampilkan. */
export const qrSvg = (text: string) => QRCode.toString(text, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
