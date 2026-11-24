# Preferências de interface do TUUDO

- Priorize o alinhamento visual em toda implementação ou correção de interface, no app inteiro. Verifique rótulos, campos, valores e ações lado a lado e entre linhas.
- Em listas e tabelas, use colunas compartilhadas entre as linhas. Alinhe valores numéricos e monetários à direita e use algarismos tabulares. O comprimento da descrição, da data ou do valor não deve deslocar as demais colunas.
- Confira o alinhamento e a ausência de sobreposição em telas estreitas e no desktop. Se precisar quebrar uma linha, mantenha valores e ações em posições consistentes.

# Publicação de correções

- Correções podem ser publicadas diretamente em produção após a validação, sem pedir nova confirmação. Confirme que a versão publicada está ativa no endereço oficial do TUUDO.

# Preservação de funcionalidades existentes

- Antes de alterar uma área, confira seu comportamento atual e os fluxos relacionados. Preserve funcionalidades que já estão funcionando; evite mudanças fora do escopo pedido.
- Para correções, mudanças de comportamento ou refatorações, execute verificações focadas nos fluxos alterados e nos fluxos próximos que poderiam regredir. Se uma verificação existente falhar, corrija-a antes de publicar ou documente claramente o bloqueio.
- Crie um ponto de restauração Git antes de mudanças amplas ou de risco. O ponto deve identificar um commit validado e publicado; não reescreva nem mova esse ponto.
- Nunca use `git reset --hard` ou restaure arquivos do usuário para voltar a um ponto de restauração. Reverta apenas os arquivos ou commits da mudança que causou a regressão, preservando alterações posteriores não relacionadas.
- Após publicar, confirme que a implantação está pronta e que o domínio oficial aponta para ela.
