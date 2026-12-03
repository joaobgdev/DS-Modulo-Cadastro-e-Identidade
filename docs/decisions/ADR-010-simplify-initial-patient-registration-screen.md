# ADR-010 — Simplificar a tela inicial do cadastro para o paciente

**Tipo:** Decisão de interface e navegação  
**Status:** Aceita  

## Contexto

O cadastro da Clínica Digital UFPE atende cinco perfis. Para um paciente com pouca familiaridade com sistemas digitais, a primeira tarefa é simples: encontrar onde começar o próprio cadastro. Apresentar de uma só vez as opções de clínica, equipe e estágio exige que a pessoa leia e descarte alternativas destinadas a outros públicos.

## Decisão

Priorizamos o paciente na primeira tela da rota `/cadastro`. Ao abrir a página, a pessoa vê o cartão **“Sou paciente”** e o botão **“Começar cadastro de paciente”**. Escolhemos esses textos para que ela possa se reconhecer na opção e saber o que acontecerá ao tocar no botão.

Reunimos os outros quatro perfis em **“Equipe e instituições”**. Quem precisa cadastrar uma clínica ou se identificar como profissional ou estudante abre esse grupo e escolhe seu perfil.

## Consequências

O paciente pode iniciar o preenchimento diretamente pelo cartão apresentado na abertura. Para os demais públicos, há uma seleção adicional antes de escolher o perfil. Por isso, o acesso a “Equipe e instituições” precisa continuar visível na primeira tela.

O benefício esperado é que pacientes com baixo letramento digital consigam iniciar o cadastro com autonomia. Para avaliar esse resultado, a equipe pode observar se um paciente chega à etapa de dados básicos sem receber instruções de outra pessoa.
