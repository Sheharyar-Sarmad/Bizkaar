import type {
  EmailTemplateIdentifier,
  RenderedEmailContent,
} from "./email.types";

import { EMAIL_TEMPLATES } from "./email.constants";

type TemplateDefinition = {
  readonly render: (
    variables: Record<string, string>,
  ) => RenderedEmailContent;
};

/** PNG copy of the official public/logo.webp (classic Outlook cannot show WebP). */
const EMAIL_LOGO_PATH = "/logo-email.png";
const EMAIL_LOGO_WIDTH = 140;
/* Same families as app/layout.tsx. Clients that block web fonts use Arial. */
const FONT = "font-family:'DM Sans',Arial,Helvetica,sans-serif;";
const DISPLAY_FONT =
  "font-family:'Bricolage Grotesque',Arial,Helvetica,sans-serif;";
const WEB_FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700&amp;family=DM+Sans:wght@400;500;600;700&amp;display=swap";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character] ?? character;
  });
}

function safeApplicationUrl(value: string): string {
  let parsed: URL;

  try {
    parsed = new URL(value);
  } catch {
    throw new Error("Invalid application URL in email template.");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Unsupported application URL protocol.");
  }

  return escapeHtml(parsed.toString());
}

/** Keeps user values on one line in the plain-text part. */
function singleLine(value: string): string {
  return value.replace(/[\r\n\u2028\u2029]+/g, " ").trim();
}

/**
 * Email clients can only load the logo from a public HTTPS origin.
 * Otherwise (local development) the brand name is shown as text.
 */
function renderBrand(applicationUrl: string): string {
  const logoUrl = new URL(EMAIL_LOGO_PATH, applicationUrl);

  if (logoUrl.protocol !== "https:") {
    return `<span style="${FONT}font-size:22px;font-weight:700;color:#0f172a;">Bizkaar</span>`;
  }

  return `<img src="${escapeHtml(logoUrl.toString())}" width="${EMAIL_LOGO_WIDTH}" alt="Bizkaar" style="display:block;width:${EMAIL_LOGO_WIDTH}px;max-width:100%;height:auto;border:0;outline:none;text-decoration:none;${FONT}font-size:22px;font-weight:700;color:#0f172a;">`;
}

const templates: Record<string, TemplateDefinition> = {
  [EMAIL_TEMPLATES.ADMIN_ACCOUNT_CREATED]: {
    render(variables) {
      const firstName = escapeHtml(variables.firstName ?? "Administrator");
      const accountName = escapeHtml(variables.accountName ?? "Bizkaar Admin");
      const appUrl = safeApplicationUrl(variables.appUrl ?? "");
      const brand = renderBrand(variables.appUrl ?? "");

      const subject = "Your Bizkaar administrator account is ready";
      const preheader = "Your account is set up. Sign in with Google to get started.";

      const textContent = [
        "BIZKAAR",
        "",
        `Welcome to Bizkaar, ${singleLine(variables.firstName ?? "Administrator")}`,
        "",
        "Your administrator account has been created successfully.",
        "",
        `Account name: ${singleLine(variables.accountName ?? "Bizkaar Admin")}`,
        "Access level: Administrator",
        "Sign-in method: Google",
        "",
        `Open Bizkaar: ${variables.appUrl}`,
        "",
        "Security notice: Bizkaar never asks for your Google password by email.",
        "If you did not expect this account, contact your platform administrator.",
        "",
        "© Bizkaar. Your business, connected.",
      ].join("\n");

      const detail = (label: string, value: string): string => `
                  <tr>
                    <td valign="top" width="38%" style="${FONT}padding:12px 0 0;font-size:14px;line-height:20px;color:#64748b;">${label}</td>
                    <td valign="top" style="${FONT}padding:12px 0 0;font-size:14px;line-height:20px;font-weight:600;color:#0f172a;word-break:break-word;">${value}</td>
                  </tr>`;

      const htmlContent = `<!doctype html>
<html lang="en" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${escapeHtml(subject)}</title>
  <!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
  <!-- Classic Outlook can fall back to Times New Roman, so it never sees the web fonts. -->
  <!--[if !mso]><!-->
  <link href="${WEB_FONTS_URL}" rel="stylesheet">
  <!--<![endif]-->
  <!--[if mso]><style>body, table, td, p, a, h1, h2, span, strong { font-family: Arial, Helvetica, sans-serif !important; }</style><![endif]-->
  <style>
    @media only screen and (max-width:620px) {
      .px { padding-left:24px !important; padding-right:24px !important; }
      .outer { padding:16px 8px !important; }
      .h1 { font-size:26px !important; line-height:33px !important; }
      .btn { display:block !important; text-align:center !important; }
      .btn-table { width:100% !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background:#eef2f8;-webkit-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${preheader}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#eef2f8">
    <tr>
      <td class="outer" align="center" style="padding:40px 16px;">
        <!--[if mso]><table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0"><tr><td><![endif]-->
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff"
          style="max-width:600px;background:#ffffff;border:1px solid #dbe3ef;border-radius:16px;">
          <tr>
            <td class="px" align="left" style="padding:28px 44px;">${brand}</td>
          </tr>
          <tr>
            <td class="px" bgcolor="#f0f5ff" style="padding:36px 44px;background:#f0f5ff;border-top:3px solid #2563eb;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td width="28" height="28" align="center" valign="middle" bgcolor="#15803d" style="${FONT}width:28px;height:28px;border-radius:14px;font-size:16px;line-height:28px;color:#ffffff;">&#10003;</td>
                  <td style="${FONT}padding-left:10px;font-size:14px;font-weight:600;color:#166534;">Account created</td>
                </tr>
              </table>
              <h1 class="h1" style="${DISPLAY_FONT}margin:20px 0 0;font-size:32px;line-height:40px;letter-spacing:-0.5px;color:#0f172a;word-break:break-word;">Welcome to Bizkaar, ${firstName}</h1>
              <p style="${FONT}margin:12px 0 0;font-size:16px;line-height:26px;color:#475569;">Your administrator account has been created successfully. Your workspace for running the business is ready.</p>
            </td>
          </tr>
          <tr>
            <td class="px" style="padding:32px 44px 0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border:1px solid #e2e8f0;border-radius:12px;">
                <tr>
                  <td style="padding:20px 22px;">
                    <h2 style="${DISPLAY_FONT}margin:0 0 4px;font-size:18px;line-height:24px;color:#0f172a;">Your account</h2>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">${detail("Account name", accountName)}${detail("Access level", "Administrator")}${detail("Sign-in method", "Google")}
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td class="px" style="padding:28px 44px 36px;">
              <!--[if mso]>
              <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${appUrl}" style="height:50px;v-text-anchor:middle;width:220px;" arcsize="20%" stroke="f" fillcolor="#2563eb">
                <w:anchorlock/>
                <center style="color:#ffffff;font-family:Arial,sans-serif;font-size:16px;font-weight:bold;">Open Bizkaar</center>
              </v:roundrect>
              <![endif]-->
              <!--[if !mso]><!-->
              <table role="presentation" class="btn-table" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="center" bgcolor="#2563eb" style="border-radius:10px;">
                    <a class="btn" href="${appUrl}" style="${FONT}display:inline-block;padding:15px 44px;font-size:16px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:10px;">Open Bizkaar</a>
                  </td>
                </tr>
              </table>
              <!--<![endif]-->
              <p style="${FONT}margin:16px 0 0;font-size:14px;line-height:22px;color:#64748b;">Use your authorized Google account to sign in.</p>
            </td>
          </tr>
          <tr>
            <td class="px" style="padding:22px 44px 28px;border-top:1px solid #e2e8f0;">
              <p style="${FONT}margin:0;font-size:13px;line-height:21px;color:#475569;"><strong>&#128274; Security notice.</strong> Bizkaar never asks for your Google password by email. If you did not expect this account, contact your platform administrator.</p>
            </td>
          </tr>
        </table>
        <!--[if mso]></td></tr></table><![endif]-->
        <p style="${FONT}margin:20px 0 0;font-size:12px;line-height:20px;color:#64748b;">&copy; Bizkaar. Your business, connected.</p>
      </td>
    </tr>
  </table>
</body>
</html>`;

      return { subject, htmlContent, textContent };
    },
  },
};

export function renderEmailTemplate(
  template: EmailTemplateIdentifier,
  variables: Record<string, string>,
): RenderedEmailContent {
  const definition = templates[template];

  if (!definition) {
    throw new Error(`Unsupported email template: ${template}`);
  }

  return definition.render(variables);
}