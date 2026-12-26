# Janela viva — design e privacidade

## Uso
- Clique na janela para abrir a aba Clima. Selecione Cidade, Campo, Praia ou Mundo de magia. A arte é SVG original em camadas, renderizada localmente. Amanhecer, dia, entardecer e noite acompanham o relógio; chuva/neve/nuvens só aparecem com uma previsão válida.
- Sem uma cidade, a janela usa o relógio do aparelho e horários ilustrativos de transição sem informar nascer/pôr do sol. A partir da escolha de uma cidade válida, o relógio e os eventos solares usam o horário local daquele destino.
- Pesquise a cidade explicitamente; é a única informação textual enviada ao geocoding. A consulta meteorológica usa apenas latitude/longitude públicas do município selecionado. O aplicativo não solicita GPS nem envia seus trackers, imagens ou registros.
- A última previsão horária e dados diários são armazenados localmente e entram no backup. Se a conexão cair, permanecem disponíveis com data de atualização; a janela deixa de exibir condição/temperatura "agora" após seis horas.
- A opção de atualização automática é voluntária (desligada inicialmente e ao trocar de cidade), somente quando a janela/aba está ativa e o aplicativo em foco. Há uma tentativa no máximo a cada 15 minutos, e somente se a última previsão tiver mais de uma hora. Não há tráfego de fundo com o app fechado.
- Remover a cidade elimina a previsão e desliga a atualização automática. As quatro vistas continuam disponíveis offline.

## Fontes (consultadas em dezembro de 2026)
- [Open-Meteo Forecast API](https://open-meteo.com/en/docs): modelo de previsão, códigos WMO, temperatura, chuva, is_day, horário local e sunrise/sunset. A interface exibe toda a lista horária disponível para hoje.
- [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api): busca manual por cidade, resultados nome, estado, país, latitude, longitude e timezone; base geográfica GeoNames.
- [Open-Meteo Licence](https://open-meteo.com/en/license) e [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): a fonte e licença aparecem no app; os dados são traduzidos e arredondados ao exibir.
- [Open-Meteo Terms](https://open-meteo.com/en/terms) e [Pricing](https://open-meteo.com/en/pricing): endpoint gratuito reservado a uso não comercial, limites e ausência de garantia de disponibilidade. Antes de uma versão comercial, obter plano/licença adequada ou substituir o provedor. Não embutir chaves privadas no frontend.
- [GeoNames](https://www.geonames.org/) para geocoding, com atribuição.

## Limites
Dados são estimativas de modelos, não observação de estação. O protótipo é offline-first e a decoração independe da previsão. Se o navegador estiver offline ou o endpoint estiver indisponível, não falha a navegação e nenhum dado fictício é exibido. O armazenamento local do cache pode ser incluído em backups; se preferir, remover a cidade antes de exportar.
