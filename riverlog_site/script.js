
// Função para adicionar linha
function adicionarLinha() {
    const linesContainer = document.getElementById('lines-container');
    const lines = linesContainer.querySelectorAll('.line');
    const newLineIndex = lines.length + 1;

    const newLine = document.createElement('div');
    newLine.className = 'line';
    newLine.innerHTML = `
        <div class="input-group">
            <input type="number" id="numero-itens-${newLineIndex}" placeholder="0" min="0">
        </div>
        <div class="input-group">
            <input type="number" id="comprimento-${newLineIndex}" placeholder="0">
        </div>
        <div class="input-group">
            <input type="number" id="largura-${newLineIndex}" placeholder="0">
        </div>
        <div class="input-group">
            <input type="number" id="altura-${newLineIndex}" placeholder="0">
        </div>
    `;

    linesContainer.appendChild(newLine);
}

// Função para calcular cubagem
function calcularCubagem() {
    const lines = document.querySelectorAll('.line');
    let volumeTotal = 0;
    let hasValidData = false;

    lines.forEach((line, index) => {
        const numeroItens = parseFloat(line.querySelector(`#numero-itens-${index + 1}`).value) || 0;
        const comprimento = parseFloat(line.querySelector(`#comprimento-${index + 1}`).value) || 0;
        const largura = parseFloat(line.querySelector(`#largura-${index + 1}`).value) || 0;
        const altura = parseFloat(line.querySelector(`#altura-${index + 1}`).value) || 0;

        if (numeroItens > 0 && comprimento > 0 && largura > 0 && altura > 0) {
            hasValidData = true;
            // Calcula volume em m³ para esta linha
            const volumeLinha = (comprimento * largura * altura) / 1000000 * numeroItens;
            volumeTotal += volumeLinha;
        }
    });

    // Exibe resultado
    const volumeElement = document.getElementById('volume-total');

    if (!hasValidData) {
        volumeElement.textContent = '';
        return;
    }

    volumeElement.textContent = `Volume Total\n${volumeTotal.toFixed(2)} m³`;
}

// Script para o formulário de cotação
class CotacaoForm {
    constructor() {
        this.form = document.getElementById('cotacao-form');
        this.submitBtn = document.getElementById('submit-btn');
        this.cidades = [];
        this.init();
    }

    async init() {
        await this.carregarCidades();
        this.setupEventListeners();
        this.setupMasks();
    }

    async carregarCidades() {
        const cacheKey = 'cidades_ibge';
        const cacheExpiry = 7 * 24 * 60 * 60 * 1000; // 7 dias

        const cached = localStorage.getItem(cacheKey);
        if (cached) {
            const { data, timestamp } = JSON.parse(cached);
            if (Date.now() - timestamp < cacheExpiry) {
                this.cidades = data;
                return;
            }
        }

        try {
            const response = await fetch('https://servicodados.ibge.gov.br/api/v1/localidades/municipios?orderBy=nome');
            const data = await response.json();
            this.cidades = data
                .filter(cidade => cidade.microrregiao && cidade.microrregiao.mesorregiao && cidade.microrregiao.mesorregiao.UF)
                .map(cidade => ({
                    nome: cidade.nome,
                    uf: cidade.microrregiao.mesorregiao.UF.sigla,
                    nomeNormalizado: this.normalizarTexto(cidade.nome)
                }));
            localStorage.setItem(cacheKey, JSON.stringify({ data: this.cidades, timestamp: Date.now() }));
        } catch (error) {
            console.error('Erro ao carregar cidades:', error);
        }
    }

    normalizarTexto(texto) {
        return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    }

    setupEventListeners() {
        // Autocomplete para origem
        const origemInput = document.getElementById('origem');
        const origemSuggestions = document.getElementById('origem-suggestions');
        this.setupAutocomplete(origemInput, origemSuggestions);

        // Autocomplete para destino
        const destinoInput = document.getElementById('destino');
        const destinoSuggestions = document.getElementById('destino-suggestions');
        this.setupAutocomplete(destinoInput, destinoSuggestions);

        // Sincronização do placeholder do textarea
        const observacoesTextarea = document.getElementById('observacoes');
        this.setupTextareaPlaceholder(observacoesTextarea);

        // Validação do WhatsApp
        const whatsappInput = document.getElementById('whatsapp');
        whatsappInput.addEventListener('input', () => this.validarWhatsapp());

        // Atualizar botão para outros campos obrigatórios
        const requiredInputs = ['origem', 'destino', 'nome', 'observacoes'];
        requiredInputs.forEach(id => {
            document.getElementById(id).addEventListener('input', () => this.updateSubmitButton());
        });

        // Submissão do formulário
        this.form.addEventListener('submit', (e) => this.handleSubmit(e));
    }

    setupAutocomplete(input, suggestionsDiv) {
        let debounceTimer;
        let selectedIndex = -1;

        input.addEventListener('input', (e) => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                const query = e.target.value.trim();
                if (query.length >= 2) {
                    this.showSuggestions(query, suggestionsDiv, input);
                } else {
                    suggestionsDiv.style.display = 'none';
                }
            }, 120);
        });

        input.addEventListener('keydown', (e) => {
            const items = suggestionsDiv.querySelectorAll('.suggestion-item');
            if (items.length === 0) return;

            if (e.key === 'ArrowDown') {
                e.preventDefault();
                selectedIndex = Math.min(selectedIndex + 1, items.length - 1);
                this.updateSelection(items, selectedIndex);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                selectedIndex = Math.max(selectedIndex - 1, -1);
                this.updateSelection(items, selectedIndex);
            } else if (e.key === 'Enter' && selectedIndex >= 0) {
                e.preventDefault();
                items[selectedIndex].click();
            } else if (e.key === 'Escape') {
                suggestionsDiv.style.display = 'none';
                selectedIndex = -1;
            }
        });

        input.addEventListener('blur', () => {
            setTimeout(() => {
                suggestionsDiv.style.display = 'none';
                selectedIndex = -1;
            }, 150);
        });

        input.addEventListener('focus', () => {
            if (input.value.trim().length >= 2) {
                this.showSuggestions(input.value.trim(), suggestionsDiv, input);
            }
        });

        // Fechar sugestões ao clicar fora
        document.addEventListener('click', (e) => {
            if (!input.contains(e.target) && !suggestionsDiv.contains(e.target)) {
                suggestionsDiv.style.display = 'none';
                selectedIndex = -1;
            }
        });

        // Fechar sugestões ao scroll
        window.addEventListener('scroll', () => {
            suggestionsDiv.style.display = 'none';
            selectedIndex = -1;
        });
    }

    showSuggestions(query, suggestionsDiv, input) {
        const queryNormalizado = this.normalizarTexto(query);
        const matches = this.cidades
            .filter(cidade => cidade.nomeNormalizado.includes(queryNormalizado))
            .slice(0, 5)
            .sort((a, b) => a.nome.localeCompare(b.nome));

        if (matches.length === 0) {
            suggestionsDiv.style.display = 'none';
            return;
        }

        suggestionsDiv.innerHTML = '';
        matches.forEach((cidade, index) => {
            const item = document.createElement('div');
            item.className = 'suggestion-item';
            item.textContent = `${cidade.nome}, ${cidade.uf}`;
            item.addEventListener('click', () => {
                input.value = `${cidade.nome}, ${cidade.uf}`;
                suggestionsDiv.style.display = 'none';
                input.dispatchEvent(new Event('input')); // Trigger validation
            });
            item.addEventListener('mouseenter', () => {
                this.clearSelection(suggestionsDiv);
                item.classList.add('selected');
            });
            suggestionsDiv.appendChild(item);
        });

        suggestionsDiv.style.display = 'block';
    }

    updateSelection(items, index) {
        this.clearSelection(items[0].parentElement);
        if (index >= 0) {
            items[index].classList.add('selected');
        }
    }

    clearSelection(container) {
        container.querySelectorAll('.suggestion-item').forEach(item => {
            item.classList.remove('selected');
        });
    }

    setupTextareaPlaceholder(textarea) {
        const placeholderText = "Observações da mercadoria: 05 caixas (15x20x20cm) 02 mesas (90x90x50cm)";

        const updatePlaceholder = () => {
            if (textarea.value.trim() === '') {
                textarea.style.setProperty('--placeholder', `"${placeholderText}"`);
            } else {
                textarea.style.setProperty('--placeholder', '""');
            }
        };

        textarea.addEventListener('input', updatePlaceholder);
        textarea.addEventListener('focus', updatePlaceholder);
        textarea.addEventListener('blur', updatePlaceholder);
        updatePlaceholder();
    }

    setupMasks() {

        // Máscara para valor NF
        const valorNfInput = document.getElementById('valor-nf');
        valorNfInput.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, '');
            if (value) {
                value = (parseInt(value) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
                e.target.value = value;
            }
        });

        // Máscara para WhatsApp
        const whatsappInput = document.getElementById('whatsapp');
        whatsappInput.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, '');
            if (value.length <= 11) {
                if (value.length <= 2) {
                    value = value;
                } else if (value.length <= 6) {
                    value = `(${value.slice(0, 2)}) ${value.slice(2)}`;
                } else if (value.length <= 10) {
                    value = `(${value.slice(0, 2)}) ${value.slice(2, 6)}-${value.slice(6)}`;
                } else {
                    value = `(${value.slice(0, 2)}) ${value.slice(2, 7)}-${value.slice(7)}`;
                }
                e.target.value = value;
            }
            this.validarWhatsapp();
        });
    }

    validarWhatsapp() {
        const whatsappInput = document.getElementById('whatsapp');
        const value = whatsappInput.value.replace(/\D/g, '');
        const isValid = value.length === 11;
        whatsappInput.setCustomValidity(isValid ? '' : 'WhatsApp deve ter 11 dígitos');
        this.updateSubmitButton();
    }

    updateSubmitButton() {
        const requiredFields = ['origem', 'destino', 'nome', 'whatsapp', 'observacoes'];
        const allFilled = requiredFields.every(id => document.getElementById(id).value.trim() !== '');
        const whatsappValid = document.getElementById('whatsapp').value.replace(/\D/g, '').length === 11;
        this.submitBtn.disabled = !(allFilled && whatsappValid);
    }

    gerarMensagem(formData) {
        const nome = formData.get('nome');
        const whatsapp = formData.get('whatsapp');
        const origem = formData.get('origem');
        const destino = formData.get('destino');
        const observacoes = formData.get('observacoes');
        const peso = formData.get('peso') || 'Não informado';
        const valorNf = formData.get('valor-nf') || 'Não informado';
        const numeroItens = formData.get('numero-itens') || 'Não informado';

        return `*Solicitação de cotação*

*Nome:* ${nome}
*WhatsApp:* ${whatsapp}

*Origem:* ${origem}
*Destino:* ${destino}

*Observações:* ${observacoes}
*Peso:* ${peso}
*Valor da NF:* ${valorNf}
*Número de itens:* ${numeroItens}

Agradeço desde já!`;
    }

    async handleSubmit(e) {
        e.preventDefault();

        const formData = new FormData(e.target);
        const mensagem = this.gerarMensagem(formData);

        // Número do WhatsApp da empresa (do footer)
        const whatsappEmpresa = '5511987337912';
        const whatsappUrl = `https://wa.me/${whatsappEmpresa}?text=${encodeURIComponent(mensagem)}`;

        // Abrir WhatsApp em nova janela
        window.open(whatsappUrl, '_blank');

        // Resetar formulário
        this.form.reset();
        this.updateSubmitButton();
    }

    parsePeso(value) {
        if (!value) return null;
        return parseFloat(value.replace(/\./g, '').replace(',', '.'));
    }

    parseValorNF(value) {
        if (!value) return null;
        return Math.round(parseFloat(value.replace('R$ ', '').replace(/\./g, '').replace(',', '.')) * 100);
    }
}

// Animação suave para rolagem
console.log('Setting up smooth scroll for anchors');
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        console.log('Anchor clicked:', this.getAttribute('href'));
        e.preventDefault();

        const targetId = this.getAttribute('href');
        if (targetId === '#') return;

        const targetElement = document.querySelector(targetId);
        console.log('Target element found:', !!targetElement);
        if (targetElement) {
            console.log('Scrolling to element with scrollIntoView');
            targetElement.scrollIntoView({ behavior: 'smooth' });
        }
    });
});

// Função para o modal do WhatsApp
document.addEventListener('DOMContentLoaded', function() {
    // Elementos do DOM
    const whatsappBtn = document.getElementById('whatsapp-btn');

    // Botão calcular cubagem
    const calcularBtn = document.getElementById('calcular-btn');
    if (calcularBtn) {
        calcularBtn.addEventListener('click', calcularCubagem);
    }

    // Botão adicionar linha
    const adicionarLinhaBtn = document.getElementById('adicionar-linha-btn');
    if (adicionarLinhaBtn) {
        adicionarLinhaBtn.addEventListener('click', adicionarLinha);
    }

    // Inicializar formulário de cotação
    new CotacaoForm();


    // Event listeners
    if (whatsappBtn) {
        whatsappBtn.addEventListener('click', function() {
            const whatsappNumbers = ['5511987337912', '5511940855593'];
            const randomIndex = Math.floor(Math.random() * whatsappNumbers.length);
            const selectedNumber = whatsappNumbers[randomIndex];
            window.open(`https://wa.me/${selectedNumber}`, '_blank');
        });
    }


    // Animação para elementos ao rolar a página
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    };

    const observer = new IntersectionObserver(function(entries) {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
            }
        });
    }, observerOptions);

    // Aplica animação a todas as seções
    document.querySelectorAll('.section').forEach(section => {
        section.style.opacity = '0';
        section.style.transform = 'translateY(20px)';
        section.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
        observer.observe(section);
    });

    // Toggle navbar para mobile
    const logo = document.querySelector('.logo');
    const navLinks = document.querySelector('.nav-links');

    logo.addEventListener('click', function() {
        navLinks.classList.toggle('active');
    });

    // Fechar navbar ao clicar em um link
    navLinks.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', function() {
            navLinks.classList.remove('active');
        });
    });
});