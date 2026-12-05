---
id: bgn015-local-iot
title: Climatização local, voz, percepção na borda e atividade de agentes
topic: home-automation
tags: ESP32, ESPHome, Home Assistant, climatização, HVAC, estado real, infravermelho, Assist, Arduino UNO Q, visão local, Tiny Engineer, eventos
source: https://www.youtube.com/watch?v=86mPu44PW_M
verified_on: 2026-12-05
confidence: video-auto-captions-and-primary-documentation
---

## Climatização e qualidade do estado — 03:44

O episódio relata que Hugo Jiménez usou Claude Code durante o desenvolvimento de uma ponte ESP32 para o controlador com fio de um ar-condicionado. O repositório do autor documenta leitura do estado, controle de modo, ventilação e temperatura alvo, aviso de filtro e sincronização com o controle de parede. O resultado relatado abrange um Panasonic W18BD3P com controlador CZ-RD514C. [Trecho](https://www.youtube.com/watch?v=86mPu44PW_M&t=224s) · [Projeto do autor](https://github.com/hugojm/panasonic-rd-bus#panasonic-rd-bus)

Para o Nivus, a primeira integração pode ler uma entidade `climate` do Home Assistant. Mostrar temperatura ambiente e alvo em campos distintos, horário da última leitura e qualidade do estado. Tratar como **confirmado** somente o retorno do equipamento, como **presumido** o último comando em uma integração de infravermelho sem retorno e como **indisponível** a perda de comunicação ou ausência de leitura. Um receptor IR compatível ajuda a acompanhar o controle remoto físico, mas detectar o sinal enviado é diferente de receber confirmação do aparelho. [Home Assistant Climate](https://www.home-assistant.io/integrations/climate/) · [ESPHome IR Remote Climate](https://esphome.io/components/climate/climate_ir/)

Após compatibilidade e leitura verificadas, avaliar comandos restritos por equipamento e limites do fabricante, com controle manual preservado. A integração ESPHome pode usar a API nativa com criptografia. [API nativa do ESPHome](https://esphome.io/components/api/) · [Roteiro do Nivus](../../../docs/PROJECT_ROADMAP.md#fase-3--integrações-domésticas-e-energia)

## Voz local — 00:38

O reaproveitamento do Echo Dot de terceira geração é um exemplo de satélite de voz dependente da variante do aparelho. Para avaliar o recurso no Nivus, começar com o fluxo Assist oficial em português e medir a latência no equipamento que vai processar a voz. O satélite captura e reproduz áudio, enquanto o Home Assistant pode fazer reconhecimento de voz, interpretação e síntese localmente. [Trecho](https://www.youtube.com/watch?v=86mPu44PW_M&t=38s) · [Assist local](https://www.home-assistant.io/voice_control/voice_remote_local_assistant/)

## Visão e som na borda — 01:45

O Smart Coop 2.0 documenta Arduino UNO Q, duas câmeras e microfone para reconhecer ovos, possíveis predadores e sons. Os autores também descrevem um painel na Arduino IoT Cloud. As legendas alternam UNO Q e GIGA, mas o projeto original identifica o UNO Q. [Trecho](https://www.youtube.com/watch?v=86mPu44PW_M&t=105s) · [Documentação do protótipo](https://hackaday.io/project/206193-smart-coop-20/details)

No Nivus, um nó capaz pode classificar imagem ou som e enviar ao Master somente o evento, o horário e a confiança. Começar com notificações e medir falsos alertas no ambiente real antes de usar a detecção em automações.

## Atividade de agentes — 05:30

O Tiny Engineer transforma eventos de um agente de programação em movimento, expressões e avisos. A documentação confirma que o ESP32-C3 recebe sinais por HTTP ou USB serial. A ideia aplicável ao Nivus é mostrar estados do executor, como em execução, aguardando aprovação, concluído e falhou, na aba Atividades. Um indicador físico é uma extensão possível depois de o painel consumir esses estados. [Trecho](https://www.youtube.com/watch?v=86mPu44PW_M&t=330s) · [Tiny Engineer](https://github.com/jamro/tiny-engineer#how-it-works)

Esta nota registra referências e propostas. Os equipamentos, as integrações e os resultados físicos não foram validados no Nivus.
