import * as vscode from 'vscode';
import { readFileSync } from 'node:fs';

const HIGH_SCORE_KEY = 'tetris.highScore';
const VIEW_TYPE = 'tetrisPlay';

let activePanel: vscode.WebviewPanel | undefined;

export function activate(context: vscode.ExtensionContext): void {
  const disposable = vscode.commands.registerCommand('tetris.play', () => {
    if (activePanel) {
      activePanel.reveal(vscode.ViewColumn.Active);
      return;
    }

    const panel = vscode.window.createWebviewPanel(VIEW_TYPE, 'Tetris', vscode.ViewColumn.Active, {
      enableScripts: true,
      retainContextWhenHidden: true,
      localResourceRoots: [
        vscode.Uri.joinPath(context.extensionUri, 'webview'),
        vscode.Uri.joinPath(context.extensionUri, 'media'),
      ],
    });

    activePanel = panel;
    panel.iconPath = vscode.Uri.joinPath(context.extensionUri, 'media', 'icon.svg');
    panel.webview.html = buildHtml(panel.webview, context);

    const messageSub = panel.webview.onDidReceiveMessage((message: { type: string; score?: number }) => {
      if (message.type === 'getHighScore') {
        const highScore = context.globalState.get<number>(HIGH_SCORE_KEY, 0);
        void panel.webview.postMessage({ type: 'highScore', score: highScore });
      } else if (message.type === 'setHighScore' && typeof message.score === 'number') {
        void context.globalState.update(HIGH_SCORE_KEY, message.score);
      }
    });

    panel.onDidDispose(() => {
      messageSub.dispose();
      activePanel = undefined;
    });

    context.subscriptions.push(panel);
  });

  context.subscriptions.push(disposable);
}

export function deactivate(): void {
  activePanel?.dispose();
  activePanel = undefined;
}

function buildHtml(webview: vscode.Webview, context: vscode.ExtensionContext): string {
  const webviewRoot = vscode.Uri.joinPath(context.extensionUri, 'webview');

  const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(webviewRoot, 'app.js'));
  const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(webviewRoot, 'style.css'));
  const nonce = getNonce();
  const csp = [
    `default-src 'none'`,
    `img-src ${webview.cspSource} data:`,
    `style-src ${webview.cspSource} 'unsafe-inline'`,
    `script-src 'nonce-${nonce}' ${webview.cspSource}`,
    `font-src ${webview.cspSource}`,
  ].join('; ');

  const templatePath = vscode.Uri.joinPath(webviewRoot, 'index.html').fsPath;
  const template = readFileSync(templatePath, 'utf8');

  return template
    .replaceAll('%%CSP%%', csp)
    .replaceAll('%%STYLE_URI%%', styleUri.toString())
    .replaceAll('%%SCRIPT_URI%%', scriptUri.toString())
    .replaceAll('%%NONCE%%', nonce);
}

function getNonce(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let text = '';
  for (let i = 0; i < 32; i++) {
    text += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return text;
}
