# TUUDO — direção visual 0.2

Revisão de 17/10/2026, após feedback de que a primeira interface parecia comum.

## Intenção

Uma pessoa organiza a própria rotina em casa, no computador ou no celular, durante o dia. A interface clara facilita a leitura; a navegação azul profunda dá presença à marca sem escurecer os dados.

Paleta: azul mineral #174E69, azul profundo #103B50, tinta #142F3D, fundo #F6F9FA, superfície azul #E7EFF3 e amarelo solar #F2CE63. Sora para marca, títulos e horários; Source Sans 3 para interface e descrições. Espaçamento entre letras nunca inferior a -0.04em nos títulos.

Assinatura: dois U desenhados em vetor, com alturas complementares e um pequeno círculo amarelo. O amarelo localiza o dia selecionado, o módulo ativo e o convite ao movimento.

## Composição

- Navegação azul com seleção amarela e marca própria.
- Hoje com título em duas linhas, compromisso destacado e semana legível.
- Agenda aberta, sem caixa, organizada por horário e divisores.
- Finanças com superfície azul suave e hierarquia nos números.
- Tarefas leves, com conclusão circular; treino com superfície amarela.
- Metas organizadas em linhas de progresso, evitando repetir cartões idênticos.
- Celular com barra inferior, conteúdo em uma coluna e área segura do dispositivo.

As cores e fontes continuam a identidade recuperada. A mudança está principalmente na composição, na escala e no uso funcional dos destaques. Os dados continuam fictícios. Não houve mudança em conexões ou bancos.

## Verificação

Build TypeScript/Vite e análise estática passaram. Os três fluxos existentes de navegador passaram: captura/persistência e foco do diálogo, seis rotas móveis sem overflow e navegação offline. Prévias desktop e móvel inspecionadas em docs/validation/redesign-desktop.png e redesign-mobile.png. A atualização da PWA foi aplicada e conferida no navegador embutido.
