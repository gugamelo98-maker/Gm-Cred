import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PlayCircle, RefreshCw, Search } from 'lucide-react';
import { Titulo, Kpi } from '@/componentes/ui';
import { brl, fmtCpf, fmtTel } from '@/util/formato';

const N8N_BASE = (import.meta.env.VITE_N8N_WEBHOOK as string | undefined) || 'https://rarelookingorca-n8n.cloudfy.live/webhook';
const WEBHOOK_TRIGGER = N8N_BASE + '/agil-lote-trafego';
const WEBHOOK_STATUS  = N8N_BASE + '/agil-lote-status';
const TOTAL_LEADS = 344;

type Lead = { id: number; cpf: string; nome: string; tel: string; data: string };

type Resultado = {
  cpf: string;
  nome: string | null;
  status: 'aprovado' | 'cadastrado_sem_margem' | 'nao_cadastrado' | 'nao_encontrado' | 'sem_autorizacao';
  margem: number | null;
  valor_liberado: number | null;
  parcelas_max: number | null;
  nome_mae: string | null;
  telefone_agil: string | null;
  telefone_bate: boolean | null;
  consultado_em: string | null;
  erro: string | null;
};

const STATUS_LABEL: Record<string, { txt: string; cls: string }> = {
  aprovado:              { txt: 'Aprovado',       cls: 'bg-green-100 text-green-800 dark:bg-green-500/20 dark:text-green-300' },
  cadastrado_sem_margem: { txt: 'Sem margem',     cls: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-500/20 dark:text-yellow-300' },
  nao_cadastrado:        { txt: 'Não cadastrado',  cls: 'bg-slate-100 text-slate-600 dark:bg-slate-500/20 dark:text-slate-300' },
  nao_encontrado:        { txt: 'Não encontrado',  cls: 'bg-slate-100 text-slate-600 dark:bg-slate-500/20 dark:text-slate-300' },
  sem_autorizacao:       { txt: 'Sem autorização', cls: 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300' },
};

// 344 leads do tráfego pago (origem=trafego_lp, sem teste)
const LEADS: Lead[] = [
  {id:4192,cpf:'49105365821',nome:'Tainaria Regina',tel:'5519994987057',data:'02/12'},
  {id:4191,cpf:'74727990768',nome:'Nilson Antonio Reis',tel:'5521976301212',data:'02/12'},
  {id:4190,cpf:'39797946878',nome:'Aline Alves dos Santos',tel:'5517981789687',data:'02/12'},
  {id:4189,cpf:'05507321442',nome:'Silvia Patricia de Moura Souza',tel:'5581991664829',data:'02/12'},
  {id:4187,cpf:'33883784877',nome:'Cayo Ferrari Marcelino',tel:'5519991016189',data:'02/12'},
  {id:4185,cpf:'01657629341',nome:'Francisca Graziella de Oliveira',tel:'558588754373',data:'02/12'},
  {id:4184,cpf:'06515332521',nome:'Gabriel da Luz dos Santos',tel:'5571993377219',data:'02/12'},
  {id:4183,cpf:'37317374857',nome:'Max Willians Trindade da Silva',tel:'5515998162285',data:'02/12'},
  {id:4181,cpf:'11606155431',nome:'Rosinaldo Santos',tel:'5511960717471',data:'02/12'},
  {id:4180,cpf:'47558854857',nome:'Denise da Silva',tel:'5515981464341',data:'02/12'},
  {id:4170,cpf:'03955642550',nome:'Vanessa Faustino da Silva',tel:'5574988154957',data:'02/12'},
  {id:4169,cpf:'07735427522',nome:'Emília Nayara Andrade Santos',tel:'5579981681204',data:'02/12'},
  {id:4167,cpf:'03468914504',nome:'Yuri Noblat Mota',tel:'5571991379633',data:'02/12'},
  {id:4165,cpf:'82200386400',nome:'Marta Cunha Reis',tel:'558194732456',data:'02/12'},
  {id:4164,cpf:'09897683763',nome:'Janaína Aparecida Ferreira Morone',tel:'5521968616773',data:'02/12'},
  {id:4163,cpf:'37303208828',nome:'Mariana Camila Castro Emerici',tel:'5555119725953',data:'02/12'},
  {id:4162,cpf:'40202408841',nome:'Celina S Reimberg',tel:'5511993711856',data:'02/12'},
  {id:4161,cpf:'70528843133',nome:'Madalena Duarte Freitas',tel:'5567992812009',data:'02/12'},
  {id:4160,cpf:'49215409858',nome:'Emilly Regina de Azevedo Nunes',tel:'5511978008871',data:'02/12'},
  {id:4151,cpf:'43359441877',nome:'Carlos Andre',tel:'5511920407656',data:'01/12'},
  {id:4150,cpf:'07155406104',nome:'Theylor Wenver Alves Canete',tel:'5561998388071',data:'01/12'},
  {id:4145,cpf:'33284471804',nome:'André Luiz Cypriano',tel:'5511949099697',data:'01/12'},
  {id:4143,cpf:'42818971861',nome:'Yago Henrique Rodrigues da Silva',tel:'5512981825226',data:'01/12'},
  {id:4140,cpf:'08499511430',nome:'Edson Moreira de Lima',tel:'5513981129687',data:'01/12'},
  {id:4136,cpf:'11893740722',nome:'Vanessa Rocha de Melo',tel:'5521959424964',data:'01/12'},
  {id:4135,cpf:'56857329885',nome:'Jenyffer Sodre',tel:'5519983483391',data:'01/12'},
  {id:4134,cpf:'02343778108',nome:'Alessandro Cordeiro de Sousa',tel:'5564981258169',data:'01/12'},
  {id:4133,cpf:'32900915899',nome:'Patrícia Piovesan Pereira',tel:'5514991063771',data:'01/12'},
  {id:4131,cpf:'53317857862',nome:'Amanda Macedo',tel:'5511978826425',data:'01/12'},
  {id:4130,cpf:'39792729828',nome:'Thayane Pereira Calado',tel:'5519982249642',data:'01/12'},
  {id:4129,cpf:'18180926621',nome:'Marcella Gomes',tel:'5531996361999',data:'01/12'},
  {id:4127,cpf:'09846828993',nome:'Yasmin Gabrieli Pires Machado',tel:'5548991307058',data:'01/12'},
  {id:4126,cpf:'13809519766',nome:'Micheli Alaide da Silva',tel:'5527997954781',data:'01/12'},
  {id:4125,cpf:'14509947844',nome:'Lucia Barbosa dos Santos Vanette',tel:'5511959564828',data:'01/12'},
  {id:4118,cpf:'29356411832',nome:'Hector Roberto da Silva Ferreira',tel:'5514982013564',data:'01/12'},
  {id:4108,cpf:'02375227999',nome:'Eduardo Fernandes',tel:'5548998499213',data:'01/12'},
  {id:4044,cpf:'45614488880',nome:'Joicimara Januária de Freitas',tel:'5511970765501',data:'30/11'},
  {id:3993,cpf:'37034132801',nome:'Gislaine Regina Barbosa',tel:'5516988447157',data:'30/11'},
  {id:3992,cpf:'61475297068',nome:'Carlos Alberto Pfeil da Costa',tel:'555183556430',data:'30/11'},
  {id:3959,cpf:'32981374800',nome:'Bruno Augusto Garcia dos Santos',tel:'5511940057733',data:'30/11'},
  {id:3942,cpf:'26887141809',nome:'Ivete Antônia',tel:'5511957978813',data:'30/11'},
  {id:3941,cpf:'43692646852',nome:'Felipe Miranda Raris',tel:'5511976382164',data:'30/11'},
  {id:3940,cpf:'45152227835',nome:'Larissa Ricardo',tel:'5511966257659',data:'30/11'},
  {id:3935,cpf:'30623820234',nome:'Raimundo Jorge Moreira',tel:'5591996373941',data:'30/11'},
  {id:3887,cpf:'85874633570',nome:'Neto Santos',tel:'5555719931175',data:'30/11'},
  {id:3877,cpf:'18731509894',nome:'Suzana Vicentina Estevam',tel:'5511953741772',data:'30/11'},
  {id:3873,cpf:'01075915295',nome:'Victor Nascimento de Oliveira',tel:'5592984229440',data:'30/11'},
  {id:3868,cpf:'09997611454',nome:'Vanessa Rodrigues',tel:'5581994505462',data:'30/11'},
  {id:3865,cpf:'44920921888',nome:'Adolfo Cesar Souza',tel:'5511972940207',data:'30/11'},
  {id:3864,cpf:'11590097912',nome:'Alesson Jose',tel:'5541997754928',data:'30/11'},
  {id:3862,cpf:'02699689114',nome:'Erica Crystina',tel:'556191480020',data:'30/11'},
  {id:3861,cpf:'25387434865',nome:'Clodoaldo César Gonzaga',tel:'5511913254329',data:'30/11'},
  {id:3860,cpf:'03859706500',nome:'Patrícia Goncalves de Jesus',tel:'5571986000056',data:'30/11'},
  {id:3859,cpf:'70201840499',nome:'Carla Emanuele Lopes',tel:'5584987937910',data:'30/11'},
  {id:3858,cpf:'47970730809',nome:'Jennifer Silva Mendes Santos',tel:'5511970127550',data:'30/11'},
  {id:3857,cpf:'13417117739',nome:'Lucimaria Jacob Erler',tel:'5527999971791',data:'30/11'},
  {id:3855,cpf:'44202096827',nome:'Tatiane Santos Siqueira',tel:'5512992568377',data:'30/11'},
  {id:3854,cpf:'06092426528',nome:'Luciana Santos',tel:'5571993547458',data:'30/11'},
  {id:3853,cpf:'70778657116',nome:'Maira Almeida Nogueira',tel:'5561992264792',data:'30/11'},
  {id:3852,cpf:'12524061779',nome:'Jeniffer Pereira Damasceno',tel:'5521994143897',data:'30/11'},
  {id:3851,cpf:'31474571840',nome:'Maira Siqueira',tel:'5511947217282',data:'30/11'},
  {id:3849,cpf:'76330044953',nome:'Sérgio Amaro Flor da Silva',tel:'5549933812449',data:'30/11'},
  {id:3848,cpf:'44326083824',nome:'Adriano Fernandes de Oliveira',tel:'5511966488174',data:'30/11'},
  {id:3846,cpf:'38179589862',nome:'Cassiano Rosado Correia',tel:'5518998192418',data:'30/11'},
  {id:3844,cpf:'48262341805',nome:'Claudinei Willian Vilas Boas De Santana',tel:'5514991728207',data:'30/11'},
  {id:3843,cpf:'09930810706',nome:'Priscilla Amaral Araujo',tel:'5521994893371',data:'30/11'},
  {id:3842,cpf:'58109419828',nome:'Rhayanne Barbosa',tel:'5511994303169',data:'30/11'},
  {id:3841,cpf:'36547342867',nome:'Paulo Leandro Rodrigues Sanches',tel:'5513988414772',data:'30/11'},
  {id:3840,cpf:'30342825836',nome:'Ed Carlos Gonçalves Dias',tel:'5511932553867',data:'30/11'},
  {id:3838,cpf:'18835948711',nome:'Michael Souza da Silva',tel:'5527996405932',data:'30/11'},
  {id:3837,cpf:'12219845605',nome:'Fernanda Rafaela dos Reis',tel:'5531975591383',data:'30/11'},
  {id:3836,cpf:'14545592767',nome:'Matheus Pereira Fraga',tel:'5527996467209',data:'30/11'},
  {id:3835,cpf:'51468015842',nome:'Tainá Aparecida da Silva Estevam',tel:'5511947987200',data:'30/11'},
  {id:3834,cpf:'04346228186',nome:'Ivanilson Donizete Nascimento da Silva',tel:'5565992321385',data:'30/11'},
  {id:3833,cpf:'04662606101',nome:'Michele Lais Souza Vieira',tel:'5562998577953',data:'30/11'},
  {id:3832,cpf:'03528710160',nome:'Mariza Viana Aquino',tel:'5567991730573',data:'30/11'},
  {id:3831,cpf:'51002891809',nome:'Leticia Viegas Ferreira',tel:'5511994876873',data:'30/11'},
  {id:3830,cpf:'04229617283',nome:'Ewerton Bota Lopes',tel:'5592984620322',data:'30/11'},
  {id:3829,cpf:'70629256160',nome:'Lucas Henrique Gomes Siqueira',tel:'5562991743501',data:'30/11'},
  {id:3828,cpf:'07460625167',nome:'Enzo Matheus',tel:'5565981208757',data:'30/11'},
  {id:3827,cpf:'42554631824',nome:'Renata de Oliveira dos Santos Brasil',tel:'5516997667616',data:'30/11'},
  {id:3824,cpf:'13033290426',nome:'Vanusia Leite Pereira',tel:'5587981482536',data:'30/11'},
  {id:3823,cpf:'03169531484',nome:'José Alberio da Silva',tel:'5581991151392',data:'30/11'},
  {id:3822,cpf:'05825736700',nome:'Mônica da Silva',tel:'5527996549336',data:'30/11'},
  {id:3821,cpf:'01830131664',nome:'Jhonny Hassen Braga',tel:'5531991717297',data:'30/11'},
  {id:3820,cpf:'86446665091',nome:'William Gabriel Santos da Silva',tel:'5551992050753',data:'30/11'},
  {id:3818,cpf:'02424686084',nome:'Camila Juliane dos Santos',tel:'5554999662330',data:'30/11'},
  {id:3817,cpf:'10401572463',nome:'Francisco Jose Pereira de Andrade',tel:'5583996352063',data:'30/11'},
  {id:3814,cpf:'14622134640',nome:'Marcelly Soares Batista',tel:'5531975218967',data:'30/11'},
  {id:3813,cpf:'04662754046',nome:'Diuane Brisolara Ferraz',tel:'5553981031230',data:'30/11'},
  {id:3811,cpf:'08170112427',nome:'Suane Karoline Ferreira dos Santos Silva',tel:'5581989913540',data:'30/11'},
  {id:3810,cpf:'31028005806',nome:'Paula Lima',tel:'5511949550906',data:'30/11'},
  {id:3809,cpf:'01583248382',nome:'Diego de Oliveira Coelho',tel:'5598988534083',data:'30/11'},
  {id:3808,cpf:'07673871394',nome:'Sara Gomes',tel:'5562996788829',data:'30/11'},
  {id:3807,cpf:'46991516805',nome:'Vagner Aparecido Barbosa',tel:'5511985350253',data:'30/11'},
  {id:3806,cpf:'12776313799',nome:'Willians de Jesus Fonseca',tel:'5527995004657',data:'30/11'},
  {id:3803,cpf:'51568229836',nome:'Priscila Vitor Batista',tel:'5511959652270',data:'30/11'},
  {id:3802,cpf:'49302606805',nome:'Gabriel Vinícius Santos de Souza',tel:'5511914935782',data:'30/11'},
  {id:3797,cpf:'13810371602',nome:'Vinicius Paulo Silva',tel:'5537999230982',data:'30/11'},
  {id:3793,cpf:'87188570000',nome:'Cristiele Rodrigues',tel:'5551981438080',data:'30/11'},
  {id:3792,cpf:'13044987946',nome:'Allyson Cristhyan Quirino Vieira',tel:'5511939624370',data:'30/11'},
  {id:3790,cpf:'01521129282',nome:'Osmar Dias Rodrigues Filho',tel:'5591984598973',data:'30/11'},
  {id:3789,cpf:'01083525956',nome:'Roselaine Aparecida Modesto Barreto',tel:'5541991388390',data:'30/11'},
  {id:3788,cpf:'09706188320',nome:'Francisco Bruno de Sousa Furtado',tel:'5585992249803',data:'30/11'},
  {id:3776,cpf:'04042637205',nome:'Jacqueline Vanessa',tel:'559180714196',data:'29/11'},
  {id:3775,cpf:'61029194327',nome:'Antonia Lima de Sousa Lima',tel:'5588994448902',data:'29/11'},
  {id:3774,cpf:'70425638243',nome:'Fabrício Farias de Bom Jesus',tel:'5592984275063',data:'28/11'},
  {id:3773,cpf:'05343469108',nome:'Marcelo Pacheco Moraes',tel:'5567999647385',data:'28/11'},
  {id:3772,cpf:'10981813607',nome:'Antônio Augusto Oliveira Araújo',tel:'5534992207495',data:'28/11'},
  {id:3771,cpf:'12820115969',nome:'Ingrid Adriany da Silva Gomes Azevedo',tel:'5543984234935',data:'28/11'},
  {id:3770,cpf:'55482886875',nome:'Ramiro Marques Monteiro',tel:'5511945399749',data:'28/11'},
  {id:3769,cpf:'70174699417',nome:'Jonatas Bernardo',tel:'5581983334908',data:'28/11'},
  {id:3736,cpf:'08354899659',nome:'Ricardo Robson',tel:'5538998869534',data:'28/11'},
  {id:3696,cpf:'04175742581',nome:'Fabyana Henrique Franklin Santos',tel:'5579999952462',data:'28/11'},
  {id:3665,cpf:'05194012047',nome:'Yuri Dornelles Gonçalves',tel:'5551998392681',data:'28/11'},
  {id:3664,cpf:'04650763193',nome:'Joel Antonio de Campos Filho',tel:'5564992187688',data:'28/11'},
  {id:3663,cpf:'30204301866',nome:'Marcos Agostinho da Silva',tel:'5511949350826',data:'28/11'},
  {id:3661,cpf:'36506056860',nome:'Ricardo Costa',tel:'5511986587870',data:'28/11'},
  {id:3659,cpf:'10527504866',nome:'Laudo de Azevedo Souza',tel:'5515997439002',data:'28/11'},
  {id:3658,cpf:'13261330635',nome:'Vladimir Felizardo Albicem',tel:'5531993415299',data:'28/11'},
  {id:3657,cpf:'08087390938',nome:'Keysse Victoria',tel:'5545999085563',data:'28/11'},
  {id:3628,cpf:'02658149522',nome:'Marcella Clarissa Ramos Ornelas',tel:'5575991562824',data:'28/11'},
  {id:3587,cpf:'02096451990',nome:'Patricia Cazella',tel:'5549999041602',data:'28/11'},
  {id:3577,cpf:'26067824884',nome:'Mauro Celso Correa',tel:'5519971329166',data:'28/11'},
  {id:3570,cpf:'42771654865',nome:'Ketley Cristini Pires Lima',tel:'5511966705823',data:'28/11'},
  {id:3566,cpf:'06466548457',nome:'Maria Juliete da Conceição',tel:'5511957879511',data:'28/11'},
  {id:3562,cpf:'07093854982',nome:'Marta Souza',tel:'5546999712040',data:'28/11'},
  {id:3539,cpf:'17279075746',nome:'Gisele Farias de Araújo',tel:'5527998716254',data:'28/11'},
  {id:3538,cpf:'09183016457',nome:'Ellison Rian Oliveira Lima',tel:'5587981391475',data:'28/11'},
  {id:3537,cpf:'01317794516',nome:'Liliane Gurriti Pessoa Nascimento',tel:'5571993018974',data:'28/11'},
  {id:3536,cpf:'40440612896',nome:'Louize Meles Patuci',tel:'5513988053851',data:'28/11'},
  {id:3534,cpf:'40568567889',nome:'Aline de Jesus dos Santos',tel:'5511959000212',data:'28/11'},
  {id:3532,cpf:'08335152500',nome:'Mauricio Rocha',tel:'557799103830',data:'28/11'},
  {id:3531,cpf:'49906381825',nome:'Letícia Ferreira Braz',tel:'5519988936004',data:'28/11'},
  {id:3530,cpf:'48527764822',nome:'Guilherme Amancio de Souza',tel:'5511918539800',data:'28/11'},
  {id:3529,cpf:'50268502862',nome:'Giovanna Batista da Silva',tel:'5511965937232',data:'28/11'},
  {id:3528,cpf:'10027001679',nome:'Tauany Alaisy do Carmo Souza',tel:'5511985857215',data:'28/11'},
  {id:3526,cpf:'39293374870',nome:'Fabianna Aparecida Ferreira da Silva',tel:'5511943187284',data:'28/11'},
  {id:3525,cpf:'67252265315',nome:'Ângela Nathalia',tel:'5585986202750',data:'28/11'},
  {id:3524,cpf:'16050701733',nome:'Douglas Martins',tel:'5524998164399',data:'28/11'},
  {id:3523,cpf:'36593598828',nome:'Nicole Caroline',tel:'5511945022145',data:'28/11'},
  {id:3522,cpf:'07820638613',nome:'Ricardo Leite da Silva',tel:'5532998228045',data:'28/11'},
  {id:3521,cpf:'05723401173',nome:'Julia Gabriella Camargo de Almeida',tel:'5566981267817',data:'28/11'},
  {id:3520,cpf:'62831851343',nome:'Ana Gabrielle Noleto da Silva',tel:'5599988010583',data:'28/11'},
  {id:3519,cpf:'00837098270',nome:'Wylliams Aires de Seixas',tel:'5547999857996',data:'28/11'},
  {id:3518,cpf:'14466167974',nome:'Luiz Eduardo Baptista',tel:'5553991318452',data:'28/11'},
  {id:3517,cpf:'26552327803',nome:'Fabiana da Silva',tel:'5511947909260',data:'28/11'},
  {id:3515,cpf:'14373922454',nome:'Caio Felipe Ferreira Gomes',tel:'558195835243',data:'28/11'},
  {id:3514,cpf:'24797815850',nome:'Alexsandra de Sousa Santos',tel:'5511930442869',data:'28/11'},
  {id:3513,cpf:'03325194060',nome:'Bruna Nunes',tel:'5511968229430',data:'28/11'},
  {id:3512,cpf:'08385038531',nome:'Gabriela Mascarenhas da Silva',tel:'5511942810093',data:'28/11'},
  {id:3511,cpf:'87992430208',nome:'Renata Pereira de Souza Silva',tel:'5587988279665',data:'28/11'},
  {id:3510,cpf:'07699374380',nome:'Maria Luiza de Sousa Dias',tel:'5567998893191',data:'28/11'},
  {id:3509,cpf:'05940571409',nome:'Ademir José de Freitas Filho',tel:'5581995431133',data:'28/11'},
  {id:3508,cpf:'38378421856',nome:'Aline Viviane da Silva',tel:'5512996016030',data:'28/11'},
  {id:3507,cpf:'31769182837',nome:'Gabriela Aparecida da Silva',tel:'5513974244492',data:'28/11'},
  {id:3506,cpf:'13860614681',nome:'Matheus Alexandre Lemes Ferreira',tel:'5531974003670',data:'28/11'},
  {id:3504,cpf:'52674492880',nome:'Cristopher Kaisch',tel:'5513997675763',data:'28/11'},
  {id:3502,cpf:'60953884309',nome:'Bruno Ricardo Magalhães Marques Cruz',tel:'559884754750',data:'28/11'},
  {id:3501,cpf:'05801306145',nome:'Josias Francisco da Silva Gontijo',tel:'5566999824627',data:'28/11'},
  {id:3500,cpf:'58138949856',nome:'Bruno Pereira de Albuquerque',tel:'5511970265257',data:'28/11'},
  {id:3499,cpf:'07879666737',nome:'Patricia Benicio',tel:'5521973650682',data:'28/11'},
  {id:3498,cpf:'03988125512',nome:'Lilia de Souza dos Santos',tel:'5511993299972',data:'28/11'},
  {id:3497,cpf:'41180753852',nome:'Ana Paula da Silva Cassemiro',tel:'5516992853971',data:'28/11'},
  {id:3495,cpf:'17991598845',nome:'Lucineide Marques',tel:'5511980995656',data:'28/11'},
  {id:3494,cpf:'48816405856',nome:'Marcela Ribeiro Franco',tel:'5511980344006',data:'28/11'},
  {id:3493,cpf:'53564913874',nome:'Kaique Santos Almeida',tel:'5511987048641',data:'28/11'},
  {id:3491,cpf:'03476562182',nome:'Luana Stephanni de Moura Paiva',tel:'556791712840',data:'28/11'},
  {id:3490,cpf:'13299567454',nome:'Luiz Guilherme Mendonça Albuquerque',tel:'5581995783658',data:'28/11'},
  {id:3489,cpf:'02826692135',nome:'Anne Elize de Souza Godoy',tel:'5567998375380',data:'28/11'},
  {id:3488,cpf:'44248745836',nome:'Luis Gustavo de Almeida',tel:'5543991393440',data:'28/11'},
  {id:3487,cpf:'11225303664',nome:'Leonardo do Nascimento',tel:'5531986202790',data:'28/11'},
  {id:3483,cpf:'41748213806',nome:'Luan Paulo Martins Silva',tel:'5517992854512',data:'28/11'},
  {id:3482,cpf:'45659727867',nome:'Larissa Caroline Duarte Amaral',tel:'5519989333439',data:'28/11'},
  {id:3481,cpf:'39448575858',nome:'Edson Vinicius Motta',tel:'5517996717351',data:'28/11'},
  {id:3480,cpf:'04661165195',nome:'Júlio César Corrêa',tel:'5567999585302',data:'28/11'},
  {id:3478,cpf:'06845907005',nome:'Larissa Soares',tel:'5551999708637',data:'28/11'},
  {id:3462,cpf:'43577934832',nome:'Jefferson Benjamin',tel:'5512991720680',data:'28/11'},
  {id:3461,cpf:'08818341570',nome:'Caio Jorge',tel:'5571991982047',data:'28/11'},
  {id:3460,cpf:'08472383423',nome:'Tiago da Silva Freire',tel:'5582993935338',data:'28/11'},
  {id:3457,cpf:'37167822892',nome:'Edilson Silva Silva',tel:'5511961990094',data:'28/11'},
  {id:3456,cpf:'71399328409',nome:'Luan Gabriel da Cunha Santos',tel:'5581989330808',data:'28/11'},
  {id:3451,cpf:'08278484635',nome:'Diego Matheus Santos Silva',tel:'5535997362677',data:'28/11'},
  {id:3448,cpf:'62520335378',nome:'Thiago de França',tel:'5598991074931',data:'28/11'},
  {id:3423,cpf:'09719209402',nome:'Marcondes Felipe Soares da Silva',tel:'5581999923359',data:'28/11'},
  {id:3418,cpf:'38081519866',nome:'Henry Gomes Pereira',tel:'5511991741918',data:'28/11'},
  {id:3415,cpf:'07022679614',nome:'Gustavo Barbosa de Aguiar',tel:'5538984192552',data:'28/11'},
  {id:3411,cpf:'00798007346',nome:'Diego C Belem',tel:'5555889931783',data:'28/11'},
  {id:3410,cpf:'28361082824',nome:'Maricene Dias da Costa',tel:'5513997496474',data:'28/11'},
  {id:3406,cpf:'08030104359',nome:'Ivonildo Vidal da Silva',tel:'558588552136',data:'28/11'},
  {id:3398,cpf:'21656871874',nome:'Ana Luiza Fagionato Trevizan dos Santos',tel:'5519997585393',data:'28/11'},
  {id:3395,cpf:'08786191438',nome:'Washington Luiz da Silva',tel:'5511994423858',data:'28/11'},
  {id:3394,cpf:'09633384397',nome:'Francisca Gabriely Rocha Fernandes',tel:'5586988653474',data:'28/11'},
  {id:3392,cpf:'03610970189',nome:'Francisca Edilma Silva Moreira',tel:'5561935002194',data:'28/11'},
  {id:3391,cpf:'60003463010',nome:'Isaac Oliveira',tel:'5551981185752',data:'28/11'},
  {id:3390,cpf:'15156954413',nome:'Samuel Elias de Lima Silva',tel:'5581995551684',data:'28/11'},
  {id:3389,cpf:'03575005559',nome:'Rosilene Matos',tel:'5571993261829',data:'28/11'},
  {id:3387,cpf:'08046111651',nome:'Diego Henrique da',tel:'553175284651',data:'28/11'},
  {id:3386,cpf:'31465384820',nome:'Agata Canedo da Silva',tel:'5511964975066',data:'28/11'},
  {id:3385,cpf:'35154035828',nome:'Edvan Marcos das Chagas',tel:'5511959087631',data:'28/11'},
  {id:3384,cpf:'96785934168',nome:'Raquel Silva',tel:'5562991186964',data:'28/11'},
  {id:3383,cpf:'82196303534',nome:'Celso Barbosa de',tel:'5511959662465',data:'28/11'},
  {id:3382,cpf:'04878650222',nome:'Athirson Pereira Reis',tel:'5541988581750',data:'28/11'},
  {id:3381,cpf:'13831521603',nome:'Amanda Oliveira',tel:'5531983502336',data:'28/11'},
  {id:3380,cpf:'42489568884',nome:'Ana Carolina de Oliveira Silva',tel:'5516991903506',data:'28/11'},
  {id:3379,cpf:'36046560870',nome:'Fatima Grasiela de Almeida Gra',tel:'5518996567872',data:'27/11'},
  {id:3378,cpf:'04097429027',nome:'Franciele da Rosa',tel:'5554996997702',data:'27/11'},
  {id:3377,cpf:'05673096739',nome:'Lucielmo Ferreira Marcos',tel:'5527996429935',data:'27/11'},
  {id:3376,cpf:'57323760895',nome:'Kamili Lopes de Sousa',tel:'5577991363389',data:'27/11'},
  {id:3375,cpf:'85769575581',nome:'Ivanilde de Sales Cardoso',tel:'5571992092288',data:'27/11'},
  {id:3373,cpf:'03262213012',nome:'Joice Tainara Quevedo Cósta',tel:'5555592054871',data:'27/11'},
  {id:3372,cpf:'46274689893',nome:'Marianna Vitória Silva de Lima',tel:'5511948855746',data:'27/11'},
  {id:3371,cpf:'36092782855',nome:'Rosemere Aparecida',tel:'5514991162337',data:'27/11'},
  {id:3370,cpf:'25801831835',nome:'Roberval Menezes',tel:'5519997700122',data:'27/11'},
  {id:3369,cpf:'80152510958',nome:'Anderson Matias',tel:'5545998552187',data:'27/11'},
  {id:3368,cpf:'16292832660',nome:'Lucas Correa Nascimento',tel:'5535991137930',data:'27/11'},
  {id:3367,cpf:'06254483599',nome:'Raphaela Ribeiro Barreto',tel:'5577988650369',data:'27/11'},
  {id:3366,cpf:'63792170370',nome:'Webert Abreu da Silva',tel:'5594992729965',data:'27/11'},
  {id:3365,cpf:'03462968548',nome:'Diego Machado dos Santos',tel:'5575933008169',data:'27/11'},
  {id:3364,cpf:'05313603264',nome:'Holden Guilherme de Melo Costa',tel:'5592981898390',data:'27/11'},
  {id:3362,cpf:'47386594801',nome:'Agton de Souza Vieira',tel:'5518981215332',data:'27/11'},
  {id:3360,cpf:'42671198809',nome:'Helena Silva Medaglia Lara',tel:'5514996569069',data:'27/11'},
  {id:3359,cpf:'08848908640',nome:'Daiane de Oliveira Nascimento',tel:'5517981068350',data:'27/11'},
  {id:3356,cpf:'19828153700',nome:'Ramon Ramos',tel:'5524981140791',data:'27/11'},
  {id:3355,cpf:'39401351864',nome:'Luciana Cristina da Silva',tel:'5517992387348',data:'27/11'},
  {id:3352,cpf:'50426509897',nome:'Ana Catarine Trevisan dos Santos',tel:'5515996611602',data:'27/11'},
  {id:3351,cpf:'36792280828',nome:'Karoline Rodrigues Pellegrini',tel:'5511951949292',data:'27/11'},
  {id:3350,cpf:'52266798820',nome:'Maria Clara de Lima Albuquerque',tel:'5511987500660',data:'27/11'},
  {id:3349,cpf:'12427704610',nome:'Bruna Martins',tel:'5534997118114',data:'27/11'},
  {id:3343,cpf:'45177221806',nome:'Vitor Hugo',tel:'5516993652491',data:'27/11'},
  {id:3337,cpf:'18597894717',nome:'Harry Jim Alcantara Júnior',tel:'5524998594760',data:'27/11'},
  {id:3327,cpf:'42013818890',nome:'Lucas dos Santos Jorge',tel:'5511999817548',data:'27/11'},
  {id:3325,cpf:'86144942548',nome:'Florisvaldo de Sousa Neto',tel:'5571993066099',data:'27/11'},
  {id:3319,cpf:'51333158807',nome:'Camila José dos Santos',tel:'5511987210468',data:'27/11'},
  {id:3318,cpf:'00121067122',nome:'Camila Couto',tel:'5561994340197',data:'27/11'},
  {id:3317,cpf:'39290404841',nome:'Maicon Ferreira de Lima',tel:'5519999703631',data:'27/11'},
  {id:3316,cpf:'05843879704',nome:'Evelyn Castro Pessanha',tel:'5521990798379',data:'27/11'},
  {id:3315,cpf:'42020461889',nome:'Rafaela Monteiro de Oliveira',tel:'5511932330600',data:'27/11'},
  {id:3292,cpf:'11040511686',nome:'Mallory Flávia Gonçalves Casais',tel:'5533999963171',data:'27/11'},
  {id:3287,cpf:'02912844509',nome:'Tiago Silva Santos',tel:'5571991831404',data:'27/11'},
  {id:3285,cpf:'35465864842',nome:'Andre Luis Caldas Moreira Junior',tel:'5512981239013',data:'27/11'},
  {id:3284,cpf:'03670743545',nome:'Marlon Pinto dos Santos',tel:'5575998462107',data:'27/11'},
  {id:3283,cpf:'16569151703',nome:'Jessika Santos',tel:'5524981363148',data:'27/11'},
  {id:3280,cpf:'46948502881',nome:'Weslley Mangueira Norberto',tel:'5511961629602',data:'27/11'},
  {id:3272,cpf:'08749571923',nome:'Claudinei Pereira',tel:'5548996243145',data:'27/11'},
  {id:3271,cpf:'49153625668',nome:'Fernando Bernardes da Silva',tel:'5534996520046',data:'27/11'},
  {id:3261,cpf:'10078278406',nome:'Tiago Virginio dos Santos',tel:'5511957634439',data:'27/11'},
  {id:3259,cpf:'39562904881',nome:'Paulo Silva Abiaki de Andrade',tel:'5519989220047',data:'27/11'},
  {id:3258,cpf:'70482209534',nome:'Marymarcia dos Santos Marques',tel:'5571982212588',data:'27/11'},
  {id:3257,cpf:'08892027964',nome:'Larissa Camargo',tel:'5543996198582',data:'26/11'},
  {id:3256,cpf:'58421025015',nome:'Marcello Antunes',tel:'5548998433626',data:'26/11'},
  {id:3255,cpf:'09148334995',nome:'Wellington Rodrigo da Silva',tel:'5544997273159',data:'26/11'},
  {id:3254,cpf:'10992059720',nome:'Valdineia Oliveira Lopes',tel:'5527999255455',data:'26/11'},
  {id:3253,cpf:'02340816009',nome:'Evandro Alves Pinto',tel:'5553999822879',data:'26/11'},
  {id:3252,cpf:'40570458803',nome:'Nathalia Coalho Figueira',tel:'5513998035500',data:'26/11'},
  {id:3251,cpf:'00558580157',nome:'Aline Fernanda Xavier dos Santos',tel:'5565999637236',data:'26/11'},
  {id:3250,cpf:'82389730230',nome:'Carlos Augusto da Silva Gonçalves',tel:'5591993791743',data:'26/11'},
  {id:3249,cpf:'11179314980',nome:'Pedro Henrique de Oliveira',tel:'5543974001337',data:'26/11'},
  {id:3248,cpf:'27848254852',nome:'Mara Regina Darrini',tel:'5517996286158',data:'26/11'},
  {id:3247,cpf:'08451313620',nome:'Fagner Ferreira da Silva',tel:'5535992304176',data:'26/11'},
  {id:3246,cpf:'06194600594',nome:'Sandra Regina Silva e Silva',tel:'5575981693525',data:'26/11'},
  {id:3245,cpf:'00999142712',nome:'Rita de Cássia da Silva Freitas',tel:'5522998268572',data:'26/11'},
  {id:3244,cpf:'44635568806',nome:'Yan Teles',tel:'5518998076439',data:'26/11'},
  {id:3243,cpf:'13655791666',nome:'Beatriz Aparecida Machado Costa',tel:'5535997169638',data:'26/11'},
  {id:3242,cpf:'04989770994',nome:'Jocemara Santos',tel:'5549998372421',data:'26/11'},
  {id:3241,cpf:'12546789643',nome:'Rayan Santos Martins',tel:'5533991255373',data:'26/11'},
  {id:3240,cpf:'39919294810',nome:'Gabriela Eduarda Taconelli da Silva',tel:'5516981663412',data:'26/11'},
  {id:3239,cpf:'09636868107',nome:'Ana Clara Oliveira',tel:'5567993525453',data:'26/11'},
  {id:3238,cpf:'33027726889',nome:'Heloiza Eleuterio',tel:'5511961813397',data:'26/11'},
  {id:3236,cpf:'47866711852',nome:'Ademir Henrique de Oliveira Lorenção',tel:'5518997851158',data:'26/11'},
  {id:3233,cpf:'06221990130',nome:'Diego Oliveira',tel:'5566999406795',data:'26/11'},
  {id:3232,cpf:'52223623883',nome:'Larissa Silva de Souza Almeida',tel:'5513988135151',data:'26/11'},
  {id:3230,cpf:'97624179920',nome:'Jelson Paixão Dias',tel:'554784626279',data:'26/11'},
  {id:3227,cpf:'44509323824',nome:'Rene Trajano',tel:'5519981751988',data:'26/11'},
  {id:3226,cpf:'33330168854',nome:'Cristiane Silva',tel:'5511919201918',data:'26/11'},
  {id:3225,cpf:'67668798315',nome:'Maria Jucineide Martins Fiuza',tel:'5585994104543',data:'26/11'},
  {id:3224,cpf:'45356492863',nome:'Douglas Manrick Mota de Freitas',tel:'5511961692960',data:'26/11'},
  {id:3223,cpf:'06556029505',nome:'Daniel Lopes Suzarte',tel:'5575982799663',data:'26/11'},
  {id:3222,cpf:'13556164680',nome:'Nayara Isamara Lainha Alves',tel:'5531991282102',data:'26/11'},
  {id:3220,cpf:'81061609120',nome:'Maria Raimunda Oliveira Pimentel',tel:'556292452805',data:'26/11'},
  {id:3219,cpf:'10098152459',nome:'Daniele Firmino da Silva',tel:'5555119523976',data:'26/11'},
  {id:3216,cpf:'83997601704',nome:'Roselene Loiola',tel:'5527988556169',data:'26/11'},
  {id:3215,cpf:'18814250707',nome:'Robson Ribeiro Lopes',tel:'5527996567601',data:'26/11'},
  {id:3214,cpf:'06288798908',nome:'Cristiane Pires Ferreira',tel:'5548991423702',data:'26/11'},
  {id:3213,cpf:'07448059297',nome:'Eduardo da Conceição Trindade',tel:'5547999515382',data:'26/11'},
  {id:3212,cpf:'38145589878',nome:'Fernanda Rodrigues da Silva',tel:'5511948862982',data:'26/11'},
  {id:3211,cpf:'16163714636',nome:'Vitória Marques Miranda',tel:'5531984963557',data:'26/11'},
  {id:3210,cpf:'45037288819',nome:'Leonardo Vulcani de França',tel:'5511986358448',data:'26/11'},
  {id:3209,cpf:'00640929257',nome:'Carlos Afonso Gonçalves da Silva',tel:'5593991909595',data:'26/11'},
  {id:3208,cpf:'04726438000',nome:'Wander Kainã Padilha Pacheco',tel:'5551989212157',data:'26/11'},
  {id:3207,cpf:'41103069810',nome:'Renata Fagiolo',tel:'5519983170672',data:'26/11'},
  {id:3204,cpf:'44084513806',nome:'Caroline Somogyi',tel:'5513920006842',data:'26/11'},
  {id:3203,cpf:'37988777858',nome:'Camila Nunes de Moraes',tel:'5511963711488',data:'26/11'},
  {id:3202,cpf:'35117554841',nome:'Leanderson Santos',tel:'5521976749488',data:'26/11'},
  {id:3201,cpf:'11785402439',nome:'Elik Andrezza',tel:'5581994701054',data:'26/11'},
  {id:3200,cpf:'56378298882',nome:'Guilherme da Rocha Rodrigues',tel:'5511988926224',data:'26/11'},
  {id:3199,cpf:'00584685289',nome:'Mirivaldo da Silva Moreira',tel:'5548991531093',data:'26/11'},
  {id:3198,cpf:'14021025774',nome:'Luiz Carlos Rodrigues da Silva',tel:'5521979864807',data:'26/11'},
  {id:3197,cpf:'04830031158',nome:'Bruno Beserra',tel:'5561998385754',data:'26/11'},
  {id:3196,cpf:'21543007821',nome:'Ederson Luiz Parraz',tel:'5514981976132',data:'26/11'},
  {id:3194,cpf:'09511602578',nome:'Yasmin Souza de Jesus',tel:'5571972696820',data:'26/11'},
  {id:3192,cpf:'12381245693',nome:'Ana Cristina Oliveira Cordeiro',tel:'553180264683',data:'26/11'},
  {id:3191,cpf:'05603607629',nome:'Jefferson Carlos da Silva',tel:'5531971714153',data:'26/11'},
  {id:3190,cpf:'01615806610',nome:'Vagner Pereira da Silva',tel:'5565999512423',data:'26/11'},
  {id:3189,cpf:'04021699139',nome:'Lacir Junior Cardoso dos Santos',tel:'5567991633815',data:'26/11'},
  {id:3188,cpf:'36172330829',nome:'Josiele Karoline Oliveira',tel:'5519993730327',data:'26/11'},
  {id:3187,cpf:'09996882438',nome:'Alison Fialho',tel:'5516976040439',data:'26/11'},
  {id:3166,cpf:'99649306072',nome:'Andrea Teixeira',tel:'5554994360941',data:'26/11'},
  {id:3165,cpf:'12952110921',nome:'Daniele Armstrong',tel:'5541992237228',data:'26/11'},
  {id:3164,cpf:'07434310570',nome:'Cristiano Oliveira',tel:'5577999646202',data:'26/11'},
  {id:3163,cpf:'00571635296',nome:'Maysa Santana Souza',tel:'5581999355485',data:'25/11'},
  {id:3162,cpf:'08096613146',nome:'Flavio da Silva Lisboa',tel:'5565998203070',data:'25/11'},
  {id:3160,cpf:'38908552880',nome:'Janaina Martins Damasceno',tel:'5516992868761',data:'25/11'},
  {id:3158,cpf:'47516769894',nome:'Juliana Pontes de Lima',tel:'5511944807745',data:'25/11'},
  {id:3157,cpf:'05325432117',nome:'Leonardo Rodrigues de Sene Menezes',tel:'5548984446541',data:'25/11'},
  {id:3133,cpf:'45351964864',nome:'Christian Rodrigues dos Santos',tel:'5515997497277',data:'25/11'},
  {id:3132,cpf:'08785837423',nome:'Petrucio Arcanjo Silva de Santana',tel:'5581997565372',data:'25/11'},
  {id:3131,cpf:'48792517803',nome:'Kawan Borges Silva',tel:'5511916023316',data:'25/11'},
  {id:3124,cpf:'33978657864',nome:'Israel Carvalho',tel:'5515991063303',data:'25/11'},
  {id:3123,cpf:'16503949774',nome:'Renan Vasconcelos da Silva',tel:'5521974082967',data:'25/11'},
  {id:3122,cpf:'36195484806',nome:'Elisangela Oliveira',tel:'5516994467892',data:'25/11'},
  {id:3121,cpf:'38517283864',nome:'Rafael da Silva Vieira',tel:'5518976032955',data:'25/11'},
  {id:3104,cpf:'96456493234',nome:'Nilcleide Aquino Damasceno',tel:'559198118584',data:'25/11'},
  {id:3103,cpf:'06913013523',nome:'Ronaldo Lima de Jesus',tel:'5573999977162',data:'25/11'},
  {id:3099,cpf:'62742795634',nome:'Janetedas Dores da Silva',tel:'5531987358706',data:'25/11'},
  {id:3026,cpf:'32059029805',nome:'Cristina Santoos',tel:'5511981377458',data:'25/11'},
  {id:2968,cpf:'15091355618',nome:'Rafael Rodrigues da Silva',tel:'5531998219433',data:'25/11'},
  {id:2962,cpf:'37687619838',nome:'Paulo Sergio Batista Crispim',tel:'5511981517805',data:'25/11'},
  {id:2953,cpf:'53480568807',nome:'Elinton Alves',tel:'5511993369610',data:'25/11'},
  {id:2809,cpf:'12010885422',nome:'Endrews Matheus de Souza Soares',tel:'5584988786355',data:'25/11'},
  {id:2768,cpf:'10782105947',nome:'Ana Carolina de Souza',tel:'5541995047375',data:'25/11'},
  {id:2767,cpf:'87644665072',nome:'Guilherme Espinosa de Araujo',tel:'5511911466933',data:'25/11'},
  {id:2765,cpf:'07772488599',nome:'Jessica Andrade Silva',tel:'5511957795447',data:'25/11'},
  {id:2762,cpf:'48249240812',nome:'Vinicius Diniz Rosa',tel:'5515997262445',data:'25/11'},
  {id:2747,cpf:'46658968870',nome:'Vinicius da Silva Pontes',tel:'5511932558489',data:'25/11'},
  {id:2746,cpf:'44598031867',nome:'Blennda Vieira',tel:'5513981971996',data:'25/11'},
  {id:2745,cpf:'57121227827',nome:'Danilo Figueira',tel:'5511946274668',data:'25/11'},
  {id:2743,cpf:'02109716061',nome:'Regina Sarassa de Barros',tel:'555193160724',data:'25/11'},
  {id:2742,cpf:'35262854893',nome:'Adolfo Farias',tel:'5511945905013',data:'25/11'},
  {id:2741,cpf:'02467424294',nome:'Márcio Antônio Santos dos Santos',tel:'5591984048613',data:'25/11'},
  {id:2740,cpf:'37883922823',nome:'Mônica Nascimento de Sousa',tel:'5511933715221',data:'25/11'},
  {id:2739,cpf:'41780007809',nome:'Munique Migani',tel:'5516992013413',data:'25/11'},
  {id:2738,cpf:'05198085766',nome:'Valesca Gonzaga Cardoso Dantas',tel:'5521990521262',data:'25/11'},
  {id:2737,cpf:'10554782480',nome:'Ana Clara',tel:'5511914927276',data:'25/11'},
];

export default function AgilLote() {
  const [busca, setBusca] = useState('');
  const [buscaRes, setBuscaRes] = useState('');
  const [disparando, setDisparando] = useState(false);
  const [erroDisparo, setErroDisparo] = useState('');
  const [resultados, setResultados] = useState<Resultado[]>([]);
  const [carregandoStatus, setCarregandoStatus] = useState(false);
  const [ultimaAtualizacao, setUltimaAtualizacao] = useState<Date | null>(null);
  const [erroStatus, setErroStatus] = useState('');
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const buscarStatus = useCallback(async () => {
    try {
      setCarregandoStatus(true);
      setErroStatus('');
      const r = await fetch(WEBHOOK_STATUS, { method: 'GET' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const data = await r.json() as { results: Resultado[]; processados: number };
      setResultados(data.results ?? []);
      setUltimaAtualizacao(new Date());
    } catch (e) {
      setErroStatus('n8n offline ou sem resultados ainda');
    } finally {
      setCarregandoStatus(false);
    }
  }, []);

  // polling a cada 15s
  useEffect(() => {
    buscarStatus();
    timerRef.current = setInterval(buscarStatus, 15000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [buscarStatus]);

  const lista = useMemo(() => {
    const q = busca.toLowerCase().trim();
    if (!q) return LEADS;
    return LEADS.filter(l =>
      l.nome.toLowerCase().includes(q) ||
      l.cpf.includes(q) ||
      fmtCpf(l.cpf).includes(q)
    );
  }, [busca]);

  const listaRes = useMemo(() => {
    const q = buscaRes.toLowerCase().trim();
    if (!q) return resultados;
    return resultados.filter(r =>
      (r.nome || '').toLowerCase().includes(q) ||
      r.cpf.includes(q) ||
      fmtCpf(r.cpf).includes(q)
    );
  }, [buscaRes, resultados]);

  async function iniciarConsulta() {
    setDisparando(true);
    setErroDisparo('');
    try {
      await fetch(WEBHOOK_TRIGGER, { method: 'GET', mode: 'no-cors' });
    } catch {
      // no-cors não dá erro mesmo se offline
    } finally {
      setDisparando(false);
    }
    // aguarda 3s e busca status para confirmar
    setTimeout(buscarStatus, 3000);
  }

  const aprovados   = resultados.filter(r => r.status === 'aprovado');
  const totalBrl    = aprovados.reduce((s, r) => s + (r.valor_liberado ?? 0), 0);
  const processados = resultados.length;

  return (
    <div>
      <Titulo
        titulo="Lote Ágil — Tráfego Pago"
        sub={`${TOTAL_LEADS} leads do tráfego pago · consulta de margem CLT na Ágil`}
        acoes={
          <div className="flex items-center gap-2">
            <button className="bt" onClick={buscarStatus} disabled={carregandoStatus} title="Atualizar resultados">
              <RefreshCw size={14} className={carregandoStatus ? 'animate-spin' : ''} />
              {ultimaAtualizacao ? ultimaAtualizacao.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : 'Atualizar'}
            </button>
            <button className="bt bt-pri" onClick={iniciarConsulta} disabled={disparando}>
              <PlayCircle size={16} />
              {disparando ? 'Disparando…' : processados > 0 ? 'Continuar Lote' : 'Iniciar Consulta Ágil'}
            </button>
          </div>
        }
      />

      {erroDisparo && (
        <div className="mb-4 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-500/10 dark:text-red-200">
          {erroDisparo}
        </div>
      )}

      {/* KPIs */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi rotulo="Consultados" valor={`${processados} / ${TOTAL_LEADS}`} />
        <Kpi rotulo="Aprovados" valor={aprovados.length} />
        <Kpi rotulo="Potencial" valor={brl(totalBrl)} />
        <Kpi rotulo="Faltam" valor={TOTAL_LEADS - processados} />
      </div>

      {/* Barra de progresso */}
      {processados > 0 && (
        <div className="mb-6 cartao p-4">
          <div className="mb-2 flex justify-between text-xs text-apagado">
            <span>Progresso do lote</span>
            <span>{processados} / {TOTAL_LEADS} ({Math.round(processados / TOTAL_LEADS * 100)}%)</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-fundo">
            <div
              className="h-2 rounded-full bg-marca transition-all duration-500"
              style={{ width: `${Math.min(100, processados / TOTAL_LEADS * 100)}%` }}
            />
          </div>
        </div>
      )}

      {/* Tabela de resultados */}
      {(processados > 0 || erroStatus) && (
        <div className="cartao overflow-x-auto mb-6">
          <div className="flex flex-wrap items-center gap-3 border-b border-borda px-4 py-3">
            <span className="text-sm font-semibold">Resultados da Ágil</span>
            <div className="relative flex-1 min-w-[200px]">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-apagado" />
              <input type="search" placeholder="Filtrar resultados…" className="campo pl-8 w-full text-sm" value={buscaRes} onChange={e => setBuscaRes(e.target.value)} />
            </div>
            {erroStatus && <span className="text-xs text-apagado">{erroStatus}</span>}
          </div>
          {!listaRes.length ? (
            <div className="p-6 text-center text-sm text-apagado">Nenhum resultado ainda.</div>
          ) : (
            <table className="tabela">
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>CPF</th>
                  <th>Status</th>
                  <th>Margem</th>
                  <th>Liberado</th>
                  <th>Parcelas</th>
                  <th>Nome da mãe</th>
                  <th>Tel. Ágil</th>
                  <th>Bate?</th>
                </tr>
              </thead>
              <tbody>
                {listaRes.map(r => {
                  const st = STATUS_LABEL[r.status] ?? { txt: r.status, cls: 'bg-slate-100 text-slate-600' };
                  return (
                    <tr key={r.cpf}>
                      <td className="font-medium">{r.nome ?? '—'}</td>
                      <td className="num">{fmtCpf(r.cpf)}</td>
                      <td><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${st.cls}`}>{st.txt}</span></td>
                      <td className="num">{r.margem != null ? brl(r.margem) : '—'}</td>
                      <td className="num">{r.valor_liberado != null ? brl(r.valor_liberado) : '—'}</td>
                      <td className="num">{r.parcelas_max ?? '—'}</td>
                      <td>{r.nome_mae ?? '—'}</td>
                      <td className="num">{r.telefone_agil ? fmtTel(r.telefone_agil) : '—'}</td>
                      <td className="text-center">{r.telefone_bate === true ? '✓' : r.telefone_bate === false ? '✗' : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Tabela de leads */}
      <div className="cartao overflow-x-auto">
        <div className="flex flex-wrap items-center gap-3 border-b border-borda px-4 py-3">
          <span className="text-sm font-semibold">Leads do tráfego pago</span>
          <div className="relative flex-1 min-w-[200px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-apagado" />
            <input
              type="search"
              placeholder="Buscar por nome ou CPF…"
              className="campo pl-8 w-full text-sm"
              value={busca}
              onChange={e => setBusca(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <span className="num shrink-0 text-sm text-apagado">
            {busca ? `${lista.length} de ${LEADS.length}` : LEADS.length} leads
          </span>
        </div>

        {!lista.length ? (
          <div className="p-6 text-center text-sm text-apagado">Nenhum lead encontrado.</div>
        ) : (
          <table className="tabela">
            <thead>
              <tr><th>#</th><th>Nome</th><th>CPF</th><th>Telefone</th><th>Data</th></tr>
            </thead>
            <tbody>
              {lista.map((l, i) => (
                <tr key={l.id}>
                  <td className="num text-apagado text-xs">{i + 1}</td>
                  <td className="font-medium">{l.nome}</td>
                  <td className="num">{fmtCpf(l.cpf)}</td>
                  <td className="num">{fmtTel(l.tel)}</td>
                  <td className="num text-apagado text-xs">{l.data}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
