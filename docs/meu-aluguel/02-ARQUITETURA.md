# Arquitetura proposta

O administrador existente é um PWA JavaScript estático com Firebase Authentication e Firestore granular por workspace. O portal será um PWA independente em `/inquilino/`, com autenticação própria e acesso apenas a dados minimizados; jamais receberá o documento administrativo completo. Os dois service workers devem ter escopos e caches independentes.

Proposta sujeita a validação: identificador imutável por contrato, convite de uso único com prazo e identidade verificada, vínculo UID/contrato e projeção somente leitura específica para o contrato. Um processamento confiável deverá validar criação, consumo e revogação e atualizar projeções automaticamente. Não confiar em código do navegador para autorização nem em copiar o estado administrativo integral. Avaliar transações e regras ou backend confiável conforme limites e testes; não ativar serviços pagos sem aprovação.

O cálculo financeiro precisa ser extraído ou encapsulado como fonte única verificável; projeções devem identificar sua versão e origem. Se não houver dados suficientes para vincular uma parcela ao contrato, sinalizar pendência de conciliação em vez de inventar valores. Encerramento, substituição e mudanças concorrentes precisam revogar acesso no servidor, sem depender de outro dispositivo abrir o app. Excluir dados reais dos testes.

Riscos conhecidos: histórico financeiro em parte indexado por unidade e mês; mais de um contrato no mesmo mês; sincronização granular e conflito; identificação atual parcialmente derivada de unidade/início; recursos não inteiramente granulares; validação de regras e arquivos individuais ainda ausente.
