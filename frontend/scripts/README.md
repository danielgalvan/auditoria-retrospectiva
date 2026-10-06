# Carregamento do PDF

`npm run build` verifica o manifest de produção para impedir que o visualizador
PDF faça parte dos imports estáticos da aplicação. O worker também não pode ser
referenciado pelos módulos iniciais nem pela página inicial.

O visualizador é importado somente quando a prévia de um PDF é renderizada.
Abrir a aplicação, abrir a lista de anexos ou visualizar uma imagem não deve
carregar o visualizador PDF. O worker é iniciado pelo PDF.js ao abrir o documento.

Limites gzip: 200 KiB para o visualizador e 450 KiB para o worker. O build informa
os tamanhos reais e falha se algum limite for ultrapassado. Esses valores medem
bytes comprimidos, não tempo de download ou renderização; a compressão efetiva
depende da configuração do servidor.

Não aumentar os limites automaticamente ao atualizar dependências. Revisar
primeiro os imports e o impacto do tamanho adicional.
