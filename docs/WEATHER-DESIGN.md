# Janela viva — design e privacidade

## Uso
- Clique na janela para abrir a aba Clima. Selecione Cidade, Campo, Praia ou Mundo de magia. A arte é SVG original em camadas, renderizada localmente. Amanhecer, dia, entardecer e noite acompanham o relógio; chuva/neve/nuvens só aparecem com uma previsão válida.
- Sem uma cidade, a janela usa o relógio do aparelho e horários ilustrativos de transição sem informar nascer/pôr do sol. A partir da escolha de uma cidade válida, o relógio e os eventos solares usam o horário local daquele destino.
- Pesquise a cidade explicitamente; é a única informação textual enviada ao geocoding. A consulta meteorológica usa apenas latitude/longitude públicas do município selecionado. Como alternativa, a pessoa pode clicar em Usar minha localização aproximada e conceder autorização no prompt nativo. O dispositivo é consultado apenas por esse clique, sem watchPosition. O aplicativo arredonda latitude/longitude a 0,1° (~11 km de latitude) antes de enviar ou salvar e descarta os demais campos. O aplicativo nunca envia seus trackers, imagens ou registros.
- A última previsão horária e dados diários são armazenados localmente e entram no backup. Se a conexão cair, permanecem disponíveis com data de atualização; a janela deixa de exibir condição/temperatura "agora" após seis horas.
- A atualização automática começa depois da escolha explícita do local, com explicação prévia e opção para desligar. Ao abrir o app, começa desligada se não houver local. Só atualiza previsão enquanto o documento está visível, sem pedir a localização novamente. A consulta automática utiliza o ponto aproximado ou a cidade que foi escolhido. Há uma tentativa no máximo a cada 15 minutos, e somente se a última previsão tiver mais de uma hora. Não há tráfego de fundo com o app fechado.
- Remover a cidade elimina a previsão e desliga a atualização automática. As quatro vistas continuam disponíveis offline.

## Fontes (consultadas em dezembro de 2026)
- [Open-Meteo Forecast API](https://open-meteo.com/en/docs): modelo de previsão, códigos WMO, temperatura, chuva, is_day, horário local e sunrise/sunset. A interface exibe toda a lista horária disponível para hoje.
- [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api): busca manual por cidade, resultados nome, estado, país, latitude, longitude e timezone; base geográfica GeoNames.
- [Open-Meteo Licence](https://open-meteo.com/en/license) e [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): a fonte e licença aparecem no app; os dados são traduzidos e arredondados ao exibir.
- [Open-Meteo Terms](https://open-meteo.com/en/terms) e [Pricing](https://open-meteo.com/en/pricing): endpoint gratuito reservado a uso não comercial, limites e ausência de garantia de disponibilidade. Antes de uma versão comercial, obter plano/licença adequada ou substituir o provedor. Não embutir chaves privadas no frontend.
- [GeoNames](https://www.geonames.org/) para geocoding, com atribuição.

## Limites
Dados são estimativas de modelos, não observação de estação. O protótipo é offline-first e a decoração independe da previsão. Se o navegador estiver offline ou o endpoint estiver indisponível, não falha a navegação e nenhum dado fictício é exibido. O armazenamento local do cache pode ser incluído em backups; se preferir, remover a cidade antes de exportar.

## Localização e calendário (evolução)
- [MDN: getCurrentPosition](https://developer.mozilla.org/pt-BR/docs/Web/API/Geolocation/getCurrentPosition) exige permissão e contexto seguro, e suporta solicitação sem alta precisão. Negação/erro deixa o local anterior intacto e orienta busca manual. Não há localização em segundo plano. O dado aproximado ainda pode representar uma região pessoal: pode ser removido da interface antes do backup.
- [MDN: Page Visibility](https://developer.mozilla.org/pt-BR/docs/Web/API/Page_Visibility_API) permite evitar atualizações automáticas quando o documento está escondido. O intervalo de previsão é de uma hora, com retentativas limitadas a 15 min. O usuário pode consultar manualmente a qualquer momento.
- O relógio e calendário do aparelho são independentes da região meteorológica; a data local muda automaticamente, inclusive virada de mês e ano, sem permissão ou serviço externo. A apresentação meteorológica usa o fuso retornado pelo Open-Meteo.

## Paisagens pictóricas
As vistas locais `room-view-{field,city,beach,magic}.webp` e variantes noturnas `-night.webp` são exibidas sobre a arte vetorial original. Se o recurso faltar, o vetor ou a imagem diurna escurecida permanece visível. A ilustração não é uma câmera real; chuva, neve, céu encoberto e estrelas são camadas indicativas, dependentes da previsão disponível. A preferência de movimento reduzido desliga animações não essenciais.
