// Modo edición: se abre tocando 5 veces la estrella del árbol.
// Guarda todo cifrado en GitHub, con una llave que solo vive en el dispositivo del dueño.
(function () {
  const REPO = "FernandoLozano2024/arbolito";
  const API = `https://api.github.com/repos/${REPO}/contents/`;
  const LLAVE = "arbolito-llave";
  const CREAR_LLAVE = "https://github.com/settings/personal-access-tokens/new?name=arbolito&description=Editar+mi+arbolito&expires_in=30&contents=write";
  let llave = "", sha = "", cambios = false, barra = null;

  const crear = html => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };

  // ---------- GitHub ----------
  async function pedir(ruta, opciones = {}) {
    let r;
    try {
      r = await fetch(API + ruta, {
        ...opciones, cache: "no-store",
        headers: { Authorization: "Bearer " + llave, Accept: "application/vnd.github+json" },
      });
    } catch { throw new Error("No hay conexión. Revisa tu internet e intenta otra vez."); }
    if (r.ok) return r.json();
    if (r.status === 401) { localStorage.removeItem(LLAVE); throw new Error("La llave no sirve o ya venció. Crea una nueva."); }
    if (r.status === 403 || r.status === 404) throw new Error("La llave no tiene permiso. Al crearla elige el repositorio arbolito y Contents: Read and write.");
    if (r.status === 409 || r.status === 422) throw new Error("La página se cambió desde otro lugar. Sal del modo edición y vuelve a entrar.");
    throw new Error("GitHub respondió con el error " + r.status + ". Intenta otra vez.");
  }
  const aBase64 = bytes => {
    let s = "";
    for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(s);
  };
  const deBase64 = b => Uint8Array.from(atob(b.replace(/\s/g, "")), c => c.charCodeAt(0));

  async function traerUltimo() {
    const r = await pedir("cartas.bin?t=" + Date.now());
    await abrirDatos(deBase64(r.content));
    sha = r.sha;
  }
  // ---------- Entrar ----------
  async function entrar() {
    if (barra || !listo) return;
    llave = localStorage.getItem(LLAVE) || "";
    if (!llave) return pedirLlave();
    try { await traerUltimo(); abrirBarra(); } catch (e) { pedirLlave(e.message); }
  }

  function pedirLlave(error = "") {
    const d = crear(`<dialog class="ed"><form>
      <h2>Modo edición</h2>
      <p class="ayuda">Solo la primera vez necesitas una llave de GitHub, para que nadie más pueda cambiar tu página.</p>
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
      llave = d.querySelector("input").value.trim();
      try { await traerUltimo(); localStorage.setItem(LLAVE, llave); d.close(); abrirBarra(); }
      catch (err) { d.querySelector(".error").textContent = err.message; }
    };
    mostrar(d);
  }
  function mostrar(d) { document.body.append(d); d.addEventListener("close", () => d.remove()); d.showModal(); }

  // ---------- Barra ----------
  function abrirBarra() {
    barra = crear(`<div class="barra"><p role="status">Toca una esfera para editarla</p>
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
      const r = await pedir("cartas.bin", { method: "PUT", body: JSON.stringify({
        message: "Actualizar", sha, content: aBase64(await cripto.cifrar(new TextEncoder().encode(JSON.stringify(datos)))) }) });
      sha = r.content.sha; cambios = false;
      decir("¡Guardado! En 1 o 2 minutos se ve en el link");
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
      ["BOTON", "Botón para cerrar la cartita"], ["TITULO_CERRADA", "Título si aún no es el día"], ["TEXTO_CERRADA", "Texto si aún no es el día"],
      ["WHATSAPP", "Tu WhatsApp con 52 (opcional)"]];
    const d = crear(`<dialog class="ed"><form method="dialog"><h2>Textos</h2>
      ${campos.map(([k, n]) => `<label>${n}<input name="${k}"></label>`).join("")}
      <label class="check"><input type="checkbox" name="ESPERAR_FECHA"> Cada esfera se abre hasta que llegue su día</label>
      <button>Listo</button></form></dialog>`);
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
    const d = crear(`<dialog class="ed"><form method="dialog"><h2></h2>
      <label>Título<input name="titulo"></label>
      <label>Mensaje<textarea name="mensaje" rows="7"></textarea></label>
      <label>Color de la esfera<select name="color">${["roja", "dorada", "perla", "verde", "azul"].map(c => `<option>${c}</option>`).join("")}</select></label>
      <label>Foto (opcional)<input type="file" name="archivo" accept="image/*"></label>
      <img alt="Foto de esta esfera" hidden><button type="button" class="suave" hidden>Quitar foto</button>
      <p class="error" role="alert"></p>
      <button class="listo">Listo</button></form></dialog>`);
    const f = d.querySelector("form"), img = d.querySelector("img"), quitar = d.querySelector(".suave"), aviso = d.querySelector(".error");
    d.querySelector("h2").textContent = "Esfera del " + Number(m.fecha.slice(8));
    f.elements.titulo.value = m.titulo; f.elements.mensaje.value = m.mensaje;
    f.elements.color.value = m.color || colorDe(i);
    const verFoto = () => { quitar.hidden = !m.foto; return ponerFoto(img, m.foto); };
    verFoto();
    f.oninput = e => {
      if (e.target.name === "archivo") return;
      m.titulo = f.elements.titulo.value; m.mensaje = f.elements.mensaje.value; m.color = f.elements.color.value;
      cambio();
    };
    quitar.onclick = () => { m.foto = ""; f.elements.archivo.value = ""; verFoto(); cambio(); };
    f.elements.archivo.onchange = async e => {
      const archivo = e.target.files[0], listo = d.querySelector(".listo");
      if (!archivo) return;
      listo.disabled = true; aviso.textContent = "Subiendo foto…";
      try {
        const chica = await achicar(archivo), nombre = `foto-${m.fecha}-${Date.now()}.bin`;
        await pedir(nombre, { method: "PUT", body: JSON.stringify({
          message: "Agregar foto", content: aBase64(await cripto.cifrar(await chica.arrayBuffer())) }) });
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
