# Eleganza Semijoias

Catálogo de fotos de semijoias que fica neste computador. As fotos e os dados não vão para a nuvem: ficam na pasta `data`. A equipe abre o catálogo no Chrome. Um celular na mesma rede Wi-Fi também consegue entrar.

O ícone da área de trabalho se chama **Eleganza**. É um atalho do Windows (não um instalador `.exe`). Ele liga o servidor e abre o Chrome. A cliente não precisa digitar comando no dia a dia.

## O que instalar antes

No computador da cliente:

1. **Node.js 22 LTS ou mais novo**, em [https://nodejs.org](https://nodejs.org). Na instalação, deixe marcada a opção de adicionar o Node ao PATH.
2. **Google Chrome**, em [https://www.google.com/chrome](https://www.google.com/chrome). Se o Chrome não estiver instalado, o atalho abre o navegador padrão.

Abra o PowerShell e confira:

```powershell
node -v
npm -v
```

Os dois comandos precisam responder com um número de versão.

## Copiar o projeto

Copie a pasta `Eleganza` para o computador da cliente, por exemplo `C:\Eleganza` ou a área de trabalho.

Leve a pasta `data` se as fotos já cadastradas forem junto. Dentro dela estão:

- `data\catalog.json` — categorias, peças e a configuração
- `data\photos` — os arquivos das fotos

Não é obrigatório copiar `node_modules` nem `dist`. Esses dois são recriados nos passos abaixo, já no computador novo.

## Preparar o catálogo

No PowerShell, entre na pasta do projeto e rode:

```powershell
cd C:\caminho\Eleganza
npm install
npm run build
```

Troque `C:\caminho\Eleganza` pelo lugar real da pasta. `npm install` baixa as dependências. `npm run build` gera a pasta `dist`, que é o site que o atalho abre.

Se `dist\index.html` não existir, o atalho avisa que o catálogo ainda não foi preparado.

## Criar o atalho na área de trabalho

Ainda no PowerShell, dentro da pasta do projeto:

```powershell
$desktop = [Environment]::GetFolderPath('Desktop')
$shell = New-Object -ComObject WScript.Shell
$lnk = $shell.CreateShortcut((Join-Path $desktop 'Eleganza.lnk'))
$lnk.TargetPath = (Join-Path (Get-Location) 'iniciar.cmd')
$lnk.WorkingDirectory = (Get-Location).Path
$lnk.WindowStyle = 1
$lnk.Description = 'Abrir o catálogo Eleganza'
$lnk.Save()
```

Isso cria **Eleganza** na área de trabalho, apontando para `iniciar.cmd`. Se a pasta do projeto for movida depois, rode esse bloco de novo.

## O que a cliente faz todo dia

1. Dá um duplo clique em **Eleganza**.
2. O Chrome abre em `http://127.0.0.1:3001`.
3. Uma janela preta fica aberta com o texto para fechar a janela quando quiser desligar. Essa janela é o servidor. Sem ela, o catálogo apaga.
4. Para desligar, fecha essa janela. Não precisa usar o Gerenciador de Tarefas.

Se o catálogo já estiver ligado, outro clique só abre o Chrome de novo e não liga uma segunda cópia.

Na primeira vez, o Windows pode perguntar se o Node.js pode usar a rede. Marque **redes privadas** e clique em **Permitir**. Sem isso, o celular não entra.

## Celular na mesma rede

O computador e o celular precisam estar no mesmo Wi-Fi. Uma rede de visitantes que isola os aparelhos não alcança o catálogo.

O endereço aparece no rodapé do site, neste formato:

```text
No celular, abra http://192.168.0.100:3001
```

O número muda de uma rede para outra. Use o endereço que estiver escrito no rodapé naquele momento. No celular dá para ver, colocar e apagar fotos, do mesmo jeito que no computador. Não há senha.

## Onde ficam as fotos

Tudo que a equipe cadastra fica em `data`, ao lado deste arquivo. Para fazer cópia de segurança, copie a pasta `data` inteira com o catálogo fechado (janela preta fechada). Para restaurar, coloque essa pasta de volta no mesmo lugar.

## Uso do dia a dia no catálogo

- **Configuração** (canto superior esquerdo) abre outra aba. Com a opção desligada, o cadastro pede só as fotos. Ligada, pede também nome, preço e observação.
- **Selecionar** marca fotos. **Baixar** salva os arquivos na pasta de downloads, para arrastar no WhatsApp Web. **Compartilhar** abre o painel do Windows para escolher o WhatsApp instalado no computador e o contato.

## Se algo falhar

- A janela diz que precisa do Node.js: a instalação do Node não entrou no PATH. Instale de novo e marque essa opção, ou reinicie o computador.
- A janela diz que o catálogo não foi preparado: rode `npm run build` de novo dentro da pasta.
- A janela diz que não foi possível ligar: feche outras janelas do Eleganza e clique no atalho outra vez. A porta usada é a **3001**.
- O Chrome não abre: confirme que o Chrome está instalado. O atalho procura em `Program Files`, `Program Files (x86)` e na pasta local do usuário.
- O celular não abre o endereço: computador e celular na mesma rede, e o aviso do Windows na primeira vez foi permitido nas redes privadas.
