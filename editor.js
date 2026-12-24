// Modo edición: se abre tocando 5 veces la estrella del árbol.
// Guarda todo cifrado en GitHub. La llave viene dentro de las cartas cifradas.
(function () {
  const CREAR_LLAVE = "https://github.com/settings/personal-access-tokens/new?name=arbolito-nueva&description=Editar+mi+arbolito&expires_in=30&contents=write";
  let sha = "", cambios = false, barra = null;

  const crear = html => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };

  async function traerUltimo() {
    const r = await pedir("cartas.bin?t=" + Date.now(), {}, true);
    await abrirDatos(deGitHub(r.content));
    sha = r.sha;
    await traerRespuestas();
    pintarTodo();
  }

  // ---------- Entrar ----------
  async function entrar() {
    if (barra || !listo) return;
    if (!datos.LLAVE) return pedirLlave();
    try { await traerUltimo(); abrirBarra(); } catch (e) {
      if (e.status === 401 || e.status === 403) return pedirLlave(e.message);
      const d = crear(`<dialog class="ed"><h2>No se pudo entrar</h2><p class="ayuda"></p><button>Cerrar</button></dialog>`);
      d.querySelector("p").textContent = e.message;
      d.querySelector("button").onclick = () => d.close();
      mostrar(d);
    }
  }
  function pedirLlave(error = "") {
    const d = crear(`<dialog class="ed"><form>
      <h2>Modo edición</h2>
      <p class="ayuda">Hace falta una llave nueva de GitHub para poder guardar.</p>
      <ol><li><a href="${CREAR_LLAVE}" target="_blank" rel="noopener">Crea tu llave aquí</a></li>
        <li>En <b>Repository access</b> elige <b>Only select repositories</b> y marca <b>arbolito</b></li>
        <li>En <b>Permissions</b> revisa que <b>Contents</b> diga <b>Read and write</b></li>
        <li>Dale a <b>Generate token</b>, cópiala y pégala aquí</li></ol>
      <label>Llave<input type="password" name="llave" autocomplete="off" required></label>
      <p class="error" role="alert"></p>
      <button>Entrar</button><button type="button" class="suave">Cancelar</button></form></dialog>`);
    d.querySelector(".error").textContent = error;
    d.querySelector(".suave").onclick = () => d.close();
    d.querySelector("form").onsubmit = async e => {
      e.preventDefault();
      const nueva = datos.LLAVE = d.querySelector("input").value.trim();
      try { await traerUltimo(); datos.LLAVE = nueva; d.close(); abrirBarra(); cambio(); decir("Dale a Guardar para terminar de poner la llave"); }
      catch (err) { d.querySelector(".error").textContent = err.message; }
    };
    mostrar(d);
  }
  function mostrar(d) { document.body.append(d); d.addEventListener("close", () => d.remove()); d.showModal(); }

  // ---------- Barra ----------
  function abrirBarra() {
    barra = crear(`<div class="barra"><p role="status">Toca una esfera para editarla. ✅ lista, ✏️ aún no la puede ver</p>
      <div><button data-a="textos">Textos</button><button data-a="guardar" class="principal">Guardar</button><button data-a="salir">Salir</button></div></div>`);
    barra.onclick = e => ({ textos: editarTextos, guardar, salir })[e.target.dataset.a]?.();
    document.body.append(barra);
    document.body.classList.add("editando");
    window.alTocarEsfera = editarEsfera;
  }
  const decir = t => { if (barra) barra.querySelector("p").textContent = t; };
  function cambio() { cambios = true; pintarTodo(); decir("Tienes cambios sin guardar"); }

  async function guardar() {
    const b = barra.querySelector(".principal");
    b.disabled = true; decir("Guardando…");
    try {
      const r = await guardarArchivo("cartas.bin", new TextEncoder().encode(JSON.stringify(datos)), sha, "Actualizar");
      sha = r.content.sha; cambios = false;
      const faltan = datos.MENSAJES.filter(m => !m.lista).length;
      decir("¡Guardado! " + (faltan ? `Sin marcar como listas: ${faltan}` : "Todas están listas"));
    } catch (e) { decir(e.message); }
    b.disabled = false;
  }
  function salir() {
    if (cambios) {
      const d = crear(`<dialog class="ed"><h2>¿Salir sin guardar?</h2><p class="ayuda">Se van a perder tus cambios.</p>
        <button data-a="no">Seguir editando</button><button data-a="si" class="suave">Salir sin guardar</button></dialog>`);
      d.onclick = e => { const a = e.target.dataset.a; if (a) d.close(); if (a === "si") { cambios = false; location.reload(); } };
      return mostrar(d);
    }
    barra.remove(); barra = null; window.alTocarEsfera = null;
    document.body.classList.remove("editando");
  }
  addEventListener("beforeunload", e => { if (cambios) e.preventDefault(); });

  // ---------- Formularios ----------
  function editarTextos() {
    const campos = [["TITULO", "Título"], ["SUBTITULO", "Subtítulo"], ["PESTANA", "Nombre de la pestaña"], ["FIRMA", "Firma de las cartitas (opcional)"],
      ["BOTON", "Botón para cerrar la cartita"], ["TITULO_CERRADA", "Título si aún no es el día"], ["TEXTO_CERRADA", "Texto si aún no es el día"]];
    const d = crear(`<dialog class="ed"><form method="dialog"><h2>Textos</h2>
      ${campos.map(([k, n]) => `<label>${n}<input name="${k}"></label>`).join("")}
      <label class="check"><input type="checkbox" name="ESPERAR_FECHA"> Cada esfera se abre hasta que llegue su día</label>
      <button>Aceptar</button></form></dialog>`);
    const f = d.querySelector("form");
    campos.forEach(([k]) => f.elements[k].value = datos[k]);
    f.elements.ESPERAR_FECHA.checked = datos.ESPERAR_FECHA;
    f.oninput = () => {
      campos.forEach(([k]) => datos[k] = f.elements[k].value);
      datos.ESPERAR_FECHA = f.elements.ESPERAR_FECHA.checked;
      cambio();
    };
    mostrar(d);
  }

  function editarEsfera(i) {
    const m = datos.MENSAJES[i];
    const d = crear(`<dialog class="ed"><form method="dialog"><h2></h2><p class="suRespuesta" hidden></p>
      <label>Título<input name="titulo"></label>
      <label>Mensaje<textarea name="mensaje" rows="7"></textarea></label>
      <label>Color de la esfera<select name="color">${["roja", "dorada", "perla", "verde", "azul"].map(c => `<option>${c}</option>`).join("")}</select></label>
      <label>Foto (opcional)<input type="file" name="archivo" accept="image/*"></label>
      <img alt="Foto de esta esfera" hidden><button type="button" class="suave" hidden>Quitar foto</button>
      <p class="error" role="alert"></p>
      <label class="check"><input type="checkbox" name="lista"> <b>Ya está lista</b>: puede abrirla cuando llegue su día</label>
      <button class="listo">Aceptar</button></form></dialog>`);
    const f = d.querySelector("form"), img = d.querySelector("img"), quitar = d.querySelector(".suave"), aviso = d.querySelector(".error");
    if (esFinal(m)) { d.classList.add("grande"); d.querySelector("textarea").rows = 18; }
    d.querySelector("h2").textContent = "Esfera del " + Number(m.fecha.slice(8));
    const ya = respuestas[m.fecha], su = d.querySelector(".suRespuesta");
    if (ya) { su.hidden = false; su.textContent = "💌 Te respondieron:\n" + ya.texto; }
    f.elements.titulo.value = m.titulo; f.elements.mensaje.value = m.mensaje;
    f.elements.color.value = m.color || colorDe(i);
    f.elements.lista.checked = !!m.lista;
    const verFoto = () => { quitar.hidden = !m.foto; return ponerFoto(img, m.foto); };
    verFoto();
    f.oninput = e => {
      if (e.target.name === "archivo") return;
      m.titulo = f.elements.titulo.value; m.mensaje = f.elements.mensaje.value; m.color = f.elements.color.value; m.lista = f.elements.lista.checked;
      cambio();
    };
    quitar.onclick = () => { m.foto = ""; f.elements.archivo.value = ""; verFoto(); cambio(); };
    f.elements.archivo.onchange = async e => {
      const archivo = e.target.files[0], listo = d.querySelector(".listo");
      if (!archivo) return;
      listo.disabled = true; aviso.textContent = "Subiendo foto…";
      try {
        const chica = await achicar(archivo), nombre = `foto-${m.fecha}-${Date.now()}.bin`;
        await guardarArchivo(nombre, new Uint8Array(await chica.arrayBuffer()), undefined, "Agregar foto");
        fotosNuevas[nombre] = URL.createObjectURL(chica);
        m.foto = nombre; verFoto(); cambio(); aviso.textContent = "";
      } catch (err) { aviso.textContent = err.message; }
      listo.disabled = false;
    };
    mostrar(d);
  }

  // Reduce la foto; al redibujarla también se borran los datos de ubicación
  function achicar(archivo) {
    return new Promise((bien, mal) => {
      const im = new Image(), url = URL.createObjectURL(archivo);
      im.onload = () => {
        const e = Math.min(1, 1400 / Math.max(im.width, im.height)), c = document.createElement("canvas");
        c.width = im.width * e; c.height = im.height * e;
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(b => b ? bien(b) : mal(new Error("No pude leer esa foto. Prueba con otra.")), "image/jpeg", .85);
      };
      im.onerror = () => mal(new Error("No pude leer esa foto. Prueba con otra."));
      im.src = url;
    });
  }

  // ---------- 5 toques en la estrella ----------
  let toques = [];
  document.querySelector(".estrella").addEventListener("click", () => {
    const ahora = Date.now();
    toques = toques.filter(t => ahora - t < 3000).concat(ahora);
    if (toques.length >= 5) { toques = []; entrar(); }
  });
})();
