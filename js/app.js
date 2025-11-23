// =========================
//  CONFIG
// =========================

// URL base del backend (.NET)
const API_BASE_URL = "http://localhost:5203";

// Aquí guardaremos las citas que vienen del backend
let citas = [];

// =========================
//  LLAMADAS A LA API
// =========================

// GET: obtener todas las citas
function cargarCitasDesdeApi() {
    const url = `${API_BASE_URL}/api/citas`;

    $.getJSON(url)
        .done(function (data) {
            console.log("Datos recibidos de la API:", data);
            citas = data; // guardamos directamente
            renderTabla();
        })
        .fail(function (jqXHR, textStatus, errorThrown) {
            console.error("Error al llamar a la API:", textStatus, errorThrown);
            alert("Error al cargar las citas desde el servidor");
        });
}

// POST: crear nueva cita
async function crearCita(cita) {
    const res = await fetch(`${API_BASE_URL}/api/citas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cita)
    });

    if (!res.ok) {
        const errorText = await res.text();
        console.error("Error HTTP al crear cita:", res.status, errorText);
        throw new Error(`Error ${res.status}: ${errorText}`);
    }

    return await res.json();
}

// PUT: actualizar cita existente
async function actualizarCita(id, cambios) {
    const res = await fetch(`${API_BASE_URL}/api/citas/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cambios)
    });

    if (!res.ok) {
        const errorText = await res.text();
        console.error("Error HTTP al actualizar cita:", res.status, errorText);
        throw new Error(`Error ${res.status}: ${errorText}`);
    }

    return await res.json();
}

// =========================
//  RENDER DE TABLA
// =========================

function renderTabla() {
    const medicoSeleccionado = $("#filtroMedico").val();       // verde, azul, rojo o todos
    const filtroPendientes = $("#filtroPendientes").val();     // pendientes o todos

    const $tbody = $("#tablaCitas");
    $tbody.empty();

    const citasFiltradas = citas.filter(cita => {
        const medico = cita.medico;
        const pendiente = cita.pendiente;

        if (medicoSeleccionado !== "todos" && medico !== medicoSeleccionado) {
            return false;
        }
        if (filtroPendientes === "pendientes" && !pendiente) {
            return false;
        }
        return true;
    });

    citasFiltradas.forEach(cita => {
        const rowClass = `medico-${cita.medico}`; // medico-verde / medico-azul / medico-rojo

        const fila = `
      <tr class="${rowClass}">
        <td class="col-pendiente">
          <input
            type="checkbox"
            class="form-check-input chk-pendiente"
            data-id="${cita.id}"
            ${cita.pendiente ? "checked" : ""}
          />
        </td>
        <td class="col-e"></td>
        <td>${cita.fecha}</td>
        <td>${cita.hora}</td>
        <td>
          <button type="button"
                  class="btn btn-link p-0 btn-detalle"
                  data-id="${cita.id}">
            ${cita.codigo}
          </button>
        </td>
        <td>
          <button type="button"
                  class="btn btn-link p-0 btn-detalle"
                  data-id="${cita.id}">
            ${cita.paciente}
          </button>
        </td>
        <td>${cita.observaciones || ""}</td>
      </tr>
    `;

        $tbody.append(fila);
    });
}

// =========================
//   INICIALIZACIÓN
// =========================

$(document).ready(function () {

    const modalDetalle = new bootstrap.Modal(document.getElementById("detalleCitaModal"));
    const modalNuevaCita = new bootstrap.Modal(document.getElementById("modalNuevaCita"));

    // 1) Cargar datos inicialmente
    cargarCitasDesdeApi();

    // 2) Filtros (médico / estado)
    $("#filtroMedico, #filtroPendientes").on("change", function () {
        renderTabla();
    });

    // 3) Marcar / desmarcar pendiente (P)
    $("#tablaAgenda").on("change", ".chk-pendiente", function () {
        const id = parseInt($(this).data("id"), 10);
        const cita = citas.find(c => c.id === id || c.id == id);
        if (cita) {
            cita.pendiente = $(this).is(":checked");
        }

        if ($("#filtroPendientes").val() === "pendientes") {
            renderTabla();
        }
    });

    // 4) Abrir modal de detalle al pulsar código o paciente
    $("#tablaAgenda").on("click", ".btn-detalle", function () {
        const id = parseInt($(this).data("id"), 10);
        const cita = citas.find(c => c.id === id || c.id == id);
        if (!cita) return;

        // Guardamos el id en un input oculto
        $("#modalIdCita").val(cita.id);

        // Inputs editables
        $("#modalFecha").val(cita.fecha);                     // "yyyy-MM-dd"
        $("#modalHora").val(cita.hora);                       // "HH:mm"
        $("#modalObservaciones").val(cita.observaciones || "");

        // Spans solo lectura
        $("#modalCodigo").text(cita.codigo);
        $("#modalPaciente").text(cita.paciente);
        $("#modalMedico").text(cita.medico);                  // "verde"/"azul"/"rojo"

        modalDetalle.show();
    });

    // 5) Guardar cambios desde el modal de detalle (PUT)
    $("#btnGuardarCambiosCita").on("click", async function () {
        const id = parseInt($("#modalIdCita").val(), 10);
        if (!id) {
            alert("No se ha podido identificar la cita.");
            return;
        }

        const cambios = {
            fecha: $("#modalFecha").val(),
            hora: $("#modalHora").val(),
            observaciones: $("#modalObservaciones").val()
        };

        try {
            const citaActualizada = await actualizarCita(id, cambios);
            console.log("Cita actualizada:", citaActualizada);

            // Actualizamos el array en memoria
            const idx = citas.findIndex(c => c.id === id || c.id == id);
            if (idx !== -1) {
                citas[idx] = citaActualizada;
            }

            renderTabla();
            modalDetalle.hide();
        } catch (err) {
            console.error(err);
            alert("No se pudieron guardar los cambios: " + (err.message || ""));
        }
    });

    // 6) Envío del formulario "Nueva Cita" (POST)
    $("#formNuevaCita").on("submit", async function (e) {
        e.preventDefault();

        const cita = {
            fecha: $("#fechaNueva").val(),
            hora: $("#horaNueva").val(),
            codigo: parseInt($("#codigoNuevo").val(), 10),
            paciente: $("#pacienteNuevo").val(),
            observaciones: $("#observacionesNueva").val(),
            medico: $("#medicoNuevo").val(),        // "verde", "azul" o "rojo"
            estado: $("#estadoNuevo").val(),
            pendiente: $("#pendienteNueva").is(":checked")
        };

        try {
            const citaCreada = await crearCita(cita);
            console.log("Cita creada en el servidor:", citaCreada);

            // Añadimos la nueva cita al array y repintamos
            citas.push(citaCreada);
            renderTabla();

            // Limpiamos formulario y cerramos modal
            $("#formNuevaCita")[0].reset();
            $("#pendienteNueva").prop("checked", true);
            modalNuevaCita.hide();

        } catch (err) {
            console.error(err);
            alert("No se pudo guardar la cita: " + (err.message || ""));
        }
    });

});
