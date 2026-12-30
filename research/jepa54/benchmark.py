"""Synthetic economic-state next-step experiment; no production input or authority.

Requires NumPy (research only; application still dependency-free).
Online encoder + EMA target + latent predictor + reconstruction anchor.
Frozen encoder/predictor evaluated through a separately fitted linear decoder.
"""
import json
import numpy as np

SEEDS = (41, 73, 101, 137, 181)

def data(seed, n, shift=False):
    rng = np.random.default_rng(seed)
    x = rng.uniform(.1, .9, (n, 3))
    y = np.clip(.15 + .72*x + .08*np.sin(5*x[:, [1,2,0]]) +
                rng.normal(0,.035,x.shape), 0, 1)
    if shift:
        # Hidden next-step regime change: same distribution of observed inputs.
        y = np.clip(1-y, 0, 1)
    return x, y

def linear(x,y):
    return np.linalg.lstsq(np.c_[x, np.ones(len(x))],y,rcond=None)[0]

def predict_linear(x,w):
    return np.c_[x,np.ones(len(x))]@w

def train(x,y,seed):
    rng=np.random.default_rng(seed)
    w=rng.normal(0,.3,(3,3))
    target=w.copy()
    p=np.eye(3)
    d=np.eye(3)
    for _ in range(400):
        h=np.tanh(x@w)
        goal=np.tanh(y@target)
        dz=2*(h@p-goal)/len(x)
        rec=2*(h@d-x)/len(x)
        dh=dz@p.T+0.5*rec@d.T
        gw=x.T@(dh*(1-h*h))
        gp=h.T@dz
        gd=0.5*h.T@rec
        w-=.08*gw; p-=.08*gp; d-=.08*gd
        target=.99*target+.01*w
    return w,p,target

def run():
    results=[]
    for seed in SEEDS:
        x,y=data(seed*10+1,600)
        probe_x,probe_y=data(seed*10+2,250)
        val_x,val_y=data(seed*10+3,250)
        cal_x,cal_y=data(seed*10+4,250)
        test_x,test_y=data(seed*10+5,250)
        shift_x,shift_y=data(seed*10+6,250,True)
        w,p,target=train(x,y,seed)
        decoder=linear(np.tanh(probe_y@target),probe_y)
        baseline=linear(x,y)
        models={
            'persistence': lambda a:a,
            'linear': lambda a:np.clip(predict_linear(a,baseline),0,1),
            'jepa_candidate': lambda a:np.clip(predict_linear(np.tanh(a@w)@p,decoder),0,1)
        }
        def mse(f,a,b):
            return float(np.mean((f(a)-b)**2))
        validation={name:mse(f,val_x,val_y) for name,f in models.items()}
        selected=min(validation,key=validation.get)
        measurements={}
        for name,f in models.items():
            # Per-row max absolute error; split-conformal 90% finite-sample rank.
            errors=np.max(np.abs(f(cal_x)-cal_y),axis=1)
            k=min(len(errors),int(np.ceil((len(errors)+1)*.9)))
            bound=float(np.sort(errors)[k-1])
            def coverage(a,b):
                return float(np.mean(np.max(np.abs(f(a)-b),axis=1)<=bound))
            measurements[name]={'validation_mse':validation[name],
                'test_mse':mse(f,test_x,test_y),'hidden_shift_mse':mse(f,shift_x,shift_y),
                'calibration_bound':bound,'test_coverage':coverage(test_x,test_y),
                'hidden_shift_coverage':coverage(shift_x,shift_y)}
        results.append({'seed':seed,'validation_selected':selected,
            'target_latent_rank':int(np.linalg.matrix_rank(np.cov(np.tanh(probe_y@target).T),tol=1e-6)),
            'models':measurements})
    return {'synthetic_only':True,'production_eligible':False,'authority':'none',
            'seed_results':results,
            'mean':{name:{k:float(np.mean([r['models'][name][k] for r in results]))
                for k in results[0]['models'][name]} for name in results[0]['models']}}
if __name__=='__main__':
    print(json.dumps(run(),indent=2,sort_keys=True,allow_nan=False))
