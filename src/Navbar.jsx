<nav>
  <div className="logo">
    <img src="./Imagenes/Logo Tecno Cash.jpeg" height="60px"/>
  </div>
  <div className="search-wrap">
    <span><i class="fa-solid fa-magnifying-glass"></i></span>
    <input type="text" id="search-input" placeholder="Busca los productos" oninput="buscarProductos()" autocomplete="off"/>
    <div id="search-dropdown" class="search-dropdown"></div>
  </div>
  <div className="nav-icons">
    <div id="auth-icons">
      <span onclick="window.location.href='./Paginas/registro.html'" title="Registrarse"><i class="fa-solid fa-user-plus"></i></span>
      <span onclick="window.location.href='./Paginas/inicio_sesion.html'" title="Iniciar sesión"><i class="fa-solid fa-user-check"></i></span>
    </div>

    <div id="session-block" style="display: none;">
      <div className="user-chip">
        <div className="avatar" id="nav-avatar"></div>
        <div className="welcome-text">
          <span>Bienvenido/a</span>
          <span id="nav-nombre"></span>
        </div>
      </div>
      <button className="btn-editar-perfil" id="btn-cambiar-datos" title="Actualizar datos">
        <i className="fa-solid fa-user-pen"></i>
      </button>
<button className="btn-editar-perfil" onclick="window.location.href='./Paginas/pedidos_cliente.html'" title="Mis pedidos">
  <i className="fa-solid fa-box-open"></i>
</button>
      <button className="btn-logout" onclick="cerrarSesion()">
        <i className="fa-solid fa-right-from-bracket"></i> Cerrar sesión
      </button>
    </div>
    <span><a href="./Paginas/carrito.html"><i className="fa-solid fa-cart-shopping"></i></a></span>
  </div>
</nav>