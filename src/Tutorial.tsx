import React, { useState } from "react";

const pages = [
  [
    ["Compara dos Pokémon", "Compare two Pokémon", "Compare dois Pokémon"],
    ["Tu Pokémon aparece a la izquierda y el rival a la derecha. Pulsa Cambiar para elegir uno por nombre o número.", "Your Pokémon is on the left and your opponent is on the right. Tap Switch to select one by name or number.", "Seu Pokémon fica à esquerda e o adversário à direita. Toque em Trocar para escolher por nome ou número."],
    ["Las barras comparan estadísticas base. Toca una ficha para ver habilidades, debilidades y resistencias.", "The bars compare base stats. Tap a card for abilities, weaknesses, and resistances.", "As barras comparam os atributos base. Toque em uma ficha para ver habilidades, fraquezas e resistências."],
  ],
  [
    ["Elige el juego y la forma", "Choose a game and form", "Escolha o jogo e a forma"],
    ["En Juegos, elige una edición clásica o usa Nacional para los datos de la generación IX.", "Open Games to pick a classic game or use National for generation IX data.", "Em Jogos, escolha uma edição clássica ou use Nacional para os dados da geração IX."],
    ["Si hay varias formas, abre la ficha y usa Forma para comparar una megaevolución o una variante regional.", "If several forms are available, open the card and use Form to compare a Mega Evolution or regional variant.", "Se houver várias formas, abra a ficha e use Forma para comparar uma Megaevolução ou variante regional."],
  ],
  [
    ["Activa el lector", "Enable scanning", "Ative o leitor"],
    ["En Android 10 o posterior, abre un combate individual. En la AYN Thor, deja el juego arriba y PokeHelper abajo.", "On Android 10 or later, start a single battle. On AYN Thor, keep the game above and PokeHelper below.", "No Android 10 ou superior, inicie uma batalha individual. No AYN Thor, deixe o jogo em cima e o PokeHelper embaixo."],
    ["Pulsa Leer → IA automática. Comparte la pantalla del juego y comprueba que la vista previa muestre el combate. Evita mostrar datos privados.", "Tap Scan → Automatic AI. Share the game screen and check that the preview shows the battle. Keep private information out of view.", "Toque em Ler → IA automática. Compartilhe a tela do jogo e confira a batalha na prévia. Evite mostrar dados privados."],
  ],
  [
    ["Ajusta los dos recuadros", "Frame both sprites", "Ajuste os dois quadros"],
    ["Elige cada lado y arrastra. Encuadra tu Pokémon de espaldas y al rival de frente. Deja espacio para el movimiento y evita los menús.", "Select each side and drag. Frame your Pokémon from behind and the opponent from the front. Allow room for movement and avoid menus.", "Escolha cada lado e arraste. Enquadre seu Pokémon de costas e o adversário de frente. Deixe espaço para o movimento e evite os menus."],
    ["Pulsa Iniciar detección. Si un ataque oculta al Pokémon, espera a que reaparezca antes de mover el recuadro.", "Tap Start detection. If a move hides a Pokémon, wait for it to reappear before adjusting the frame.", "Toque em Iniciar detecção. Se um golpe esconder o Pokémon, espere que ele reapareça antes de ajustar o quadro."],
  ],
  [
    ["Corrige una lectura", "Correct a match", "Corrija uma leitura"],
    ["Si falla un lado, pulsa Cambiar y elige la especie correcta. El otro lado seguirá en automático.", "If one side is wrong, tap Switch and pick the correct species. The other side stays automatic.", "Se um lado estiver errado, toque em Trocar e escolha a espécie correta. O outro lado continua automático."],
    ["Para volver al lector, abre Cambiar y pulsa Volver a detección automática. Para terminar la captura, abre el lector y pulsa Detener.", "To unpin, open Switch and tap Resume automatic detection. To end capture, open the scanner and tap Stop.", "Para liberar, abra Trocar e toque em Retomar detecção automática. Para encerrar a captura, abra o leitor e toque em Parar."],
  ],
];

export function Tutorial({lang, android, close}: {lang:number; android:boolean; close:()=>void}) {
  const [step, go] = useState(0);
  const count = android ? pages.length : 2;
  const [title, first, tip] = pages[step];
  const last = step === count - 1;
  return <section className="tutorial">
    <div aria-live="polite" aria-atomic="true">
      <div className="steps" aria-hidden>{pages.slice(0,count).map((_,i) =>
        <span key={i} className={i<=step ? "lit" : ""} />)}</div>
      <h4><span>{step+1}/{count}</span> {title[lang]}</h4>
      <p>{first[lang]}</p>
      <p>{tip[lang]}</p>
      {!android && last && <p>{["La lectura automática está disponible en Android 10 o posterior.", "Live scanning is available on Android 10 or later.", "A leitura automática está disponível no Android 10 ou superior."][lang]}</p>}
    </div>
    <div className="flex justify-between">
      <button disabled={!step} onClick={()=>go(step-1)}>‹ {["Anterior","Previous","Anterior"][lang]}</button>
      <button onClick={()=>{if(last) close(); else go(step+1);}}>
        {last ? ["Listo","Done","Concluir"][lang] : ["Siguiente ›","Next ›","Próximo ›"][lang]}
      </button>
    </div>
  </section>;
}
