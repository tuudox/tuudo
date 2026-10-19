# TUUDO — direção visual 0.3

Atualização de 19/10/2026: a integração atual da paleta escura aprovada, grade alinhada de Hoje e suas verificações está em [VISUAL-APROVADO.md](VISUAL-APROVADO.md). As informações abaixo registram a direção anterior.

Revisão de 18/10/2026, com as preferências de tema e privacidade.

## Intenção

Uma pessoa organiza a própria rotina em casa, no computador ou no celular, durante o dia. A interface clara facilita a leitura; a navegação azul profunda dá presença à marca sem escurecer os dados.

Paleta clara: azul mineral #174E69, azul profundo #103B50, tinta #142F3D, fundo #F6F9FA, superfície azul #E7EFF3 e amarelo solar #F2CE63. No modo escuro, o fundo muda para #102D38, as superfícies para #173844 e #1C414E, o texto para #EDF4F5 e os divisores para #38545E; azul mineral claro #79C3DC mantém contraste para ações. O amarelo continua reservado à seleção e aos destaques. Sora para marca, títulos e horários; Source Sans 3 para interface e descrições. Espaçamento entre letras nunca inferior a -0.04em nos títulos.

Assinatura: dois U desenhados em vetor, com alturas complementares e um pequeno círculo amarelo. O amarelo localiza o dia selecionado, o módulo ativo e o convite ao movimento.

## Composição

- Navegação azul com seleção amarela e marca própria.
- Hoje com título em duas linhas, compromisso destacado e semana legível.
- Agenda aberta, sem caixa, organizada por horário e divisores.
- Finanças com superfície azul suave e hierarquia nos números.
- Tarefas leves, com conclusão circular; treino com superfície amarela.
- Metas organizadas em linhas de progresso, evitando repetir cartões idênticos.
- Celular com barra inferior, conteúdo em uma coluna e área segura do dispositivo.
- Preferências persistentes para alternar o tema claro/escuro e ocultar valores monetários no app inteiro.
- No celular, “Lançar” abre um formulário curto para despesa, receita ou compra simples no cartão; despesas e receitas atualizam o saldo como realizadas.

As cores e fontes continuam a identidade recuperada. Esta etapa estende o sistema existente com tema escuro e preferências locais, sem alterar dados financeiros ou integrações.

## Verificação

Build TypeScript/Vite e análise estática passaram. Os três fluxos existentes de navegador passaram: captura/persistência e foco do diálogo, seis rotas móveis sem overflow e navegação offline. Prévias desktop e móvel inspecionadas em docs/validation/redesign-desktop.png e redesign-mobile.png. A atualização da PWA foi aplicada e conferida no navegador embutido.
