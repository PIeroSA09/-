// ===== CLAVE =====
// Cambia estos 3 números por tu combinación (0-9 cada uno)
const claveCorrecta = [0, 8, 9];

let combinacion = [0, 0, 0];

function render(){
  for(let i=0;i<3;i++){
    document.getElementById(`d${i}`).textContent = combinacion[i];
  }
}

function cambiar(pos, delta){
  combinacion[pos] = (combinacion[pos] + delta + 10) % 10;
  render();
  verificarClave();
}

function verificarClave(){
  const ok = combinacion.every((n,i)=> n === claveCorrecta[i]);
  const status = document.getElementById('status');
  if(ok){
    status.textContent = '¡Correcto!';
    status.style.color = '#ff0';
    setTimeout(()=> location.href = 'sorpresa.html', 800);
  }else{
    status.textContent = 'Intenta de nuevo, mi amor <3';
    status.style.color = '#fff';
  }
}

render();
