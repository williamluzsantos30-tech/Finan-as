# Lançar pelo WhatsApp

Você manda `mercado 240` num chat do WhatsApp e, da próxima vez que abrir o
app, o lançamento já está na fila do **Revisar** — igual ao que vem do extrato.

---

## Antes de começar: o pulo do gato

**O número do bot não pode ser o seu número do WhatsApp.**

Um número registrado na API da Meta deixa de funcionar no app do WhatsApp. Você
continua usando seu celular normalmente — só precisa de **um segundo número**
(um chip pré-pago serve) para ser o "robô" que recebe suas mensagens.

Na prática: você abre uma conversa com esse número e manda os gastos.

Se isso te atrapalha, veja [Plano B](#plano-b-telegram) no fim.

### O que vai custar

Nada, no seu volume. A Meta dá **1.000 mensagens de serviço grátis por mês**, e
só conta as que o **bot responde** — as suas não contam. Mesmo mandando 10
gastos por dia, dá ~300 respostas/mês. ([pricing](https://developers.facebook.com/docs/whatsapp/pricing))

---

## 1. Banco (5 min)

No Supabase Studio → SQL Editor, rode `supabase/whatsapp.sql`.

Depois descubra seu `user_id` em **Authentication → Users** e rode:

```sql
insert into public.entrada_remetente (telefone, user_id, apelido)
values ('5531999998888', 'seu-user-id-aqui', 'meu celular');
```

O telefone é **o seu**, com DDI e DDD, só dígitos. É assim que o sistema sabe
de quem é a mensagem — **mensagem de número que não está nessa tabela é jogada
fora**, então ninguém lança nada na sua conta.

## 2. App da Meta (20–30 min)

1. [developers.facebook.com](https://developers.facebook.com) → **Meus apps** →
   **Criar app** → tipo **Empresa**.
2. Adicione o produto **WhatsApp**.
3. Em **Configuração da API**, cadastre o número do bot (o segundo chip) e
   confirme pelo código que chega nele.
4. Anote o **Identificação do número de telefone** (`WHATSAPP_PHONE_ID`).
5. Gere um **token permanente**: Configurações do negócio → Usuários do sistema
   → criar um admin → Gerar token com `whatsapp_business_messaging`.
   O token temporário da tela inicial **vence em 24h** e vai te dar dor de
   cabeça — use o permanente.
6. Em **Configurações do app → Básico**, copie a **Chave secreta do app**
   (`WHATSAPP_APP_SECRET`).

## 3. Publicar a função (5 min)

```powershell
npx supabase login
```

```powershell
npx supabase link --project-ref SEU_PROJECT_REF
```

```powershell
npx supabase secrets set WHATSAPP_VERIFY_TOKEN=uma-frase-que-voce-inventa WHATSAPP_APP_SECRET=cole-aqui WHATSAPP_TOKEN=cole-aqui WHATSAPP_PHONE_ID=cole-aqui
```

```powershell
npx supabase functions deploy whatsapp --no-verify-jwt
```

> `--no-verify-jwt` é obrigatório: quem chama é a Meta, que não tem como mandar
> um JWT do Supabase. A autenticação de verdade é a assinatura HMAC que a
> função confere a cada chamada — sem ela a URL seria pública.

A URL fica `https://SEU_PROJECT_REF.supabase.co/functions/v1/whatsapp`.

## 4. Ligar o webhook (5 min)

No app da Meta → WhatsApp → **Configuração**:

- **URL de retorno de chamada**: a URL acima
- **Token de verificação**: a mesma frase do `WHATSAPP_VERIFY_TOKEN`
- **Verificar e salvar**
- Em **Campos do webhook**, assine **`messages`** ← sem isso nada chega

## 5. Testar

Mande `mercado 240` do seu celular para o número do bot. Ele responde
"Anotei...". Abra o app: está na fila do Revisar.

---

## O que dá pra escrever

O mesmo de sempre, porque é o mesmo interpretador do app:

| Mensagem | Vira |
|---|---|
| `mercado 240` | R$ 240, categoria Mercado, conta padrão |
| `ifood 45 ontem` | R$ 45, data de ontem, Comida fora |
| `tenis 600 6x nubank` | 6× R$ 100 no Nubank, em 6 faturas seguidas |
| `recebi 5000 salario` | entrada de R$ 5.000 |
| `uber 23,50` | R$ 23,50 |

**Sem valor não vira nada.** `bom dia` ou só `mercado` são descartados — o app
mostra no Revisar o que ignorou, pra você não ficar achando que entrou.

**Sem dizer a conta**, vai pra primeira conta que não é cartão. Tirar de um
cartão por engano bagunçaria a fatura, que é mais chato de desfazer.

---

## Como foi montado, e por quê

A função **só guarda o texto cru**. Quem interpreta é o app.

Dois motivos. O interpretador precisa das **suas** contas, categorias e das
regras que ele aprendeu com as suas correções — tudo isso mora no app. E
assim o servidor nunca precisa ler suas finanças para anotar "mercado 240".

A caixa de entrada é uma **tabela separada**, não a `financas`. A `financas`
guarda tudo num jsonb só: se o webhook tivesse que ler, alterar e gravar de
volta, uma mensagem chegando enquanto você mexe no celular faria um dos dois
lados perder o que fez.

A Meta **reenvia** o evento quando acha que não entregou. Por isso a tabela tem
índice único no id da mensagem: reenvio não vira lançamento duplicado.

---

## Plano B: Telegram

Se não quiser um segundo chip, o Telegram faz o mesmo em ~10 minutos: fala com
o @BotFather, ele te dá um token, e pronto — sem conta de empresa, sem número
dedicado, sem verificação. A caixa de entrada e o resto do código são os
mesmos; muda só o adaptador do webhook.

Peça e eu escrevo.
