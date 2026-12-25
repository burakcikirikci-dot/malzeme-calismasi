"""Reproduce exploratory summaries from the archived Stage 1 choices."""
from pathlib import Path
import pandas as pd
import numpy as np
import statsmodels.api as sm
# Finds the folder that holds data/ (the data package, or this repository once the shared data are copied into it)
here = Path(__file__).resolve()
root = next((q for q in here.parents if (q/'data/deney_tamamlayanlar.csv').exists()), None)
if root is None:
    raise SystemExit('data/deney_tamamlayanlar.csv not found: participant data are available from the corresponding author on reasonable request.')
out = root / 'out'
out.mkdir(exist_ok=True)
d = pd.read_csv(root/'data/deney_tamamlayanlar.csv').query('dikkat_gecti == True').copy()
p = pd.read_csv(root/'data/paket_tablosu.csv')
assert len(d)==d.katilimci_id.nunique()==161 and len(p)==p.paket.nunique()==256
surfaces = dict(zemin='',duvar='BC',tavan='C',masa='CD')
x = pd.concat([pd.DataFrame(dict(student=d.katilimci_id,early=(d.grup=='B').astype(int),
 surface=s, decisive=(d['olcut_'+s]=='Çevresel etki').astype(int),
 cue=d['a1_'+s].isin(list(keys)).astype(int),lowest=d['a1_'+s+'_en_dusuk_karbon'].astype(int)))
 for s,keys in surfaces.items()],ignore_index=True)
three=x.query("surface!='zemin'")
d.filter(regex='^puan_').mean().to_csv(out/'Fig4A.csv')
for name,data,key,y in [('Fig4B',three,'decisive','cue'),('Fig4C',x,'decisive','lowest'),('Fig5A',x,'early','decisive')]:
    data.groupby(key)[y].agg(['sum','size','mean']).to_csv(out/(name+'.csv'))
    model=sm.GEE.from_formula(y+' ~ '+key+' + C(surface)',groups='student',data=data,
      cov_struct=sm.cov_struct.Exchangeable(),family=sm.families.Binomial()).fit()
    print(name, np.exp(model.params[key]),np.exp(model.conf_int().loc[key].values),model.pvalues[key])
print('At least once',x.groupby(['early','student']).decisive.max().groupby(level=0).sum())
rows=[]
for label,limit,fixed in [('all',4,[]),('one',1,[]),('wall fixed',1,['duvar']),('ceiling fixed',1,['tavan']),('both fixed',1,['duvar','tavan'])]:
    reductions=[]
    for _,r in d.iterrows():
        changes=sum((p[s]!=r['a1_'+s]).astype(int) for s in surfaces)
        original=p[changes==0].iloc[0]
        assert np.isclose(original.karbon_kg,r.a1_karbon) and original.maliyet_tl==r.a1_maliyet
        mask=(changes<=limit)&(p.maliyet_tl<=r.a1_maliyet)
        for s in fixed:
            mask &= p[s]==r['a1_'+s]
        reductions.append(100*(original.karbon_kg-p.loc[mask,'karbon_kg'].min())/original.karbon_kg)
    count=sum(v>0 for v in reductions)
    rows.append([label,count,100*count/len(d),np.median(reductions)])
pd.DataFrame(rows,columns=['scenario','n','percent','median_pct']).to_csv(out/'Fig5B_S7.csv',index=False)
d['revision']=d.degisen_yuzey_sayisi>0
rows=[]
for t in [0,5,10]:
    h=d[d.sure_a2_sn>=t]
    for label,g in [('A',h[h.grup=='A']),('B',h[h.grup=='B']),('all',h)]:
        rows.append([t,label,g.revision.sum(),len(g),100*g.revision.mean(),(g.karbon_farki_a2_a1<0).sum()])
pd.DataFrame(rows,columns=['seconds','group','revisions','n','percent','lower']).to_csv(out/'S8.csv',index=False)
print(d.groupby('revision').sure_a2_sn.agg(['min','median']))
