import type { ModelId } from "./models";
export const TOTAL = 144;
export const MODELS: { id: ModelId; nome: string; sentido: string; texto: string; specs: [string, string][]; preco: string }[] = [
  {
    id: "abend", nome: "Abend", sentido: "Anoitecer",
    texto: "O mostrador começa castanho no centro e escurece até o preto na borda, como a avenida nos vinte minutos depois do pôr do sol. As ondas são gravadas em torno a mão, uma linha por vez.",
    specs: [["Caixa", "39 mm, ouro rosa 18 quilates"], ["Mostrador", "Guilloché castanho esfumado"], ["Função", "Pequeno segundeiro às 6 horas"], ["Pulseira", "Bezerro castanho, costura à mão"]],
    preco: "€ 18.400",
  },
  {
    id: "mitternacht", nome: "Mitternacht", sentido: "Meia-noite",
    texto: "Aventurina preta com pontos de cobre e uma lua que é uma esfera de verdade, metade ouro, metade laca. Ela gira uma vez a cada 29 dias e meio. A que você vê aqui está na fase da lua de hoje.",
    specs: [["Caixa", "39 mm em almofada, aço preto"], ["Mostrador", "Aventurina preta"], ["Função", "Lua esférica às 6 horas"], ["Pulseira", "Bezerro preto, costura cobre"]],
    preco: "€ 26.900",
  },
  {
    id: "morgen", nome: "Morgen", sentido: "Amanhecer",
    texto: "O mostrador é uma grade de quadrados vazados, e por ela a primeira luz entra no movimento. Dá para ver o balanço bater oito vezes por segundo sem virar o relógio.",
    specs: [["Caixa", "39 mm, ouro branco 18 quilates"], ["Mostrador", "Quadrícula vazada, laca castanha"], ["Função", "Calibre à vista pela frente"], ["Pulseira", "Bezerro mel, costura clara"]],
    preco: "€ 31.200",
  },
];
