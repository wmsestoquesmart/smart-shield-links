# Smart Shield — Links

Página de links na bio da Smart Shield (estilo Linktree): lojista parceiro, máquinas de recorte, catálogo, atendimento comercial, suporte, banco de talentos e redes sociais.

Site estático, sem build: `index.html` + `maquina-360.mp4` + `maquina-poster.jpg` + `fav.png`.

## Onde editar

No começo do `<script>` do `index.html`, o objeto `LINKS` guarda os endereços dos botões. Os que estiverem vazios mostram "Link ainda não cadastrado" ao toque:

- `maquinas` (cartão das máquinas de recorte)
- `tiktok`

`ENVIO` é o endereço do Google Apps Script que recebe o formulário do banco de talentos.
