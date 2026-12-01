const sharp=require('sharp');const D='/home/komp/dev-digest-presentation/screenshots/';const O=process.argv[2];
const jobs={ 'list':['01-pr-list',264,52,1336,948],'brief':['16-pr-overview-23',264,52,1336,948],'blast':['02-pr-overview',264,52,1336,948],
'diff':['03-pr-diff',264,365,1336,635],'runs':['04-pr-findings',264,52,1336,948],'evals':['07-agent-evals',544,52,1056,948],
'wizard':['08b-ci-wizard',371,278,858,444],'skills':['09-skills',264,52,1336,948],'conv':['10-conventions',400,60,1060,790],
'multi':['11-multi-agent',264,52,1336,948],'disagree':['11b-multi-disagree',264,40,1336,680],'tour':['12-tour',264,690,1336,310]};
(async()=>{for(const [k,[f,l,t,w,h]] of Object.entries(jobs)){await sharp(D+f+'.png').extract({left:l,top:t,width:w,height:h}).toFile(O+'/'+k+'.png');console.log(k,w,h)}})();
