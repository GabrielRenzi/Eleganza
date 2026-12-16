# Eleganza Semijoias

Catálogo local de fotos de semijoias. As fotos e os dados ficam na pasta `data` deste computador. Nada é enviado para a nuvem.

No dia a dia, um atalho na área de trabalho liga o catálogo e abre o Google Chrome. Quem usa o sistema não precisa digitar comando.

## O que instalar

1. **Node.js 22 LTS ou mais novo**: [https://nodejs.org](https://nodejs.org). Na instalação, deixe marcada a opção de adicionar o Node ao PATH.
2. **Google Chrome**: [https://www.google.com/chrome](https://www.google.com/chrome). Se o Chrome não estiver instalado, o atalho abre o navegador padrão.

No PowerShell, confira se os dois comandos respondem com um número de versão:

```powershell
node -v
npm -v
```

## Baixar o projeto

```powershell
git clone https://github.com/GabrielRenzi/Eleganza.git
cd Eleganza
npm install
npm run build
```

`npm install` baixa as dependências. `npm run build` gera a pasta `dist`, que é o site aberto pelo atalho. Sem `dist\index.html`, o atalho avisa que o catálogo ainda não foi preparado.

O clone não traz fotos já cadastradas. Elas ficam só no computador, em `data\catalog.json` e `data\photos`.

## Criar o atalho na área de trabalho

No PowerShell, dentro da pasta do projeto:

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

Isso cria o atalho **Eleganza** na área de trabalho. Ele aponta para `iniciar.cmd`. Não é um instalador `.exe`. Se a pasta do projeto for movida, rode o bloco de novo.

## Uso de todos os dias

1. Dê um duplo clique em **Eleganza**.
2. O Chrome abre em `http://127.0.0.1:3001`.
3. Deixe aberta a janela preta. Ela é o servidor. Fechar essa janela desliga o catálogo.
4. Se o catálogo já estiver ligado, outro clique só abre o Chrome de novo.

Na primeira vez, o Windows pode perguntar se o Node.js pode usar a rede. Marque **redes privadas** e clique em **Permitir**. Sem isso, o celular não entra.

## Celular na mesma rede

O computador e o celular precisam estar no mesmo Wi-Fi. Uma rede de visitantes que isola os aparelhos não alcança o catálogo.

O endereço aparece no rodapé, neste formato:

```text
No celular, abra http://192.168.0.100:3001
```

Use o endereço escrito no rodapé naquele momento. O número muda conforme a rede. No celular dá para ver, colocar e apagar fotos. Não há senha.

## Como o catálogo funciona

- As categorias ficam na página inicial. Dentro de cada categoria, **Adicionar fotos** é o único lugar para incluir fotos.
- **Configuração**, no canto superior esquerdo, abre na mesma página. A seta no canto superior esquerdo volta. Nome, preço e observação são opções separadas. O que estiver ligado aparece no cadastro e vai na mensagem do WhatsApp.
- Com o preço ligado, só o preço é digitado. Embaixo o sistema mostra **À vista** (10% a menos) e **6x no cartão** (o preço dividido por 6).
- **Selecionar** marca fotos. A barra oferece **Baixar**, **Compartilhar** e **Excluir**. Excluir pede confirmação e apaga só as fotos marcadas.
- **Baixar** salva os arquivos na pasta de downloads, para arrastar no WhatsApp Web.
- **Compartilhar** abre o painel do Windows para escolher o WhatsApp e o contato. A mensagem leva o preço, o valor à vista e o parcelado de cada item selecionado. O nome da loja não vai nessa mensagem.

## Cópias das fotos

Com o catálogo fechado, copie a pasta `data` inteira. Para restaurar, coloque essa pasta de volta no mesmo lugar.

## Se algo falhar

- A janela diz que precisa do Node.js: a instalação não entrou no PATH. Instale de novo com essa opção marcada, ou reinicie o computador.
- A janela diz que o catálogo não foi preparado: rode `npm run build` de novo dentro da pasta.
- A janela diz que não foi possível ligar: feche outras janelas do Eleganza e clique no atalho outra vez. A porta usada é a **3001**.
- O Chrome não abre: confirme que ele está instalado.
- O celular não abre o endereço: os dois aparelhos precisam estar na mesma rede, e o Windows precisa ter permitido o Node nas redes privadas.
